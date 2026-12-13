// corsaplay-media.exe: "Was laeuft gerade" ueber die Windows Media Session (dieselbe Quelle wie das Lautstaerke-
// Overlay von Windows). Uebernommen aus CabPlay (plugin/src/bridge/media.cpp), hier als eigener Prozess fuer die App.
//
//   stdout: eine JSON-Zeile pro Aenderung
//     {"t":"media","available":true,"app":"Spotify.exe","title":..,"artist":..,"album":..,"playing":true,
//      "positionMs":..,"durationMs":..,"artId":3}                       (Zustand; Position nur bei Spruengen neu)
//     {"t":"art","artId":3,"type":"image/jpeg","data":"<base64>"}    (Cover, nur wenn es sich aendert)
//     ... ,"shuffle":0|1|-1,"repeat":0|1|2|-1,"seek":true   (Zufall/Wiederholen: -1 = kann der Player nicht;
//                                                          Wiederholen 1 = Titel, 2 = Liste; seek = Springen moeglich)
//   stdin:  eine Zeile pro Befehl: toggle | play | pause | next | previous | shuffle | repeat | seek <ms> | quit
//
// Spotify wird bevorzugt, sonst die aktuelle Mediensitzung. Kein API-Key, kein Premium.
#include <unknwn.h>
#include <windows.h>

#include <algorithm>
#include <atomic>
#include <chrono>
#include <condition_variable>
#include <cstdio>
#include <cwctype>
#include <deque>
#include <iostream>
#include <mutex>
#include <string>
#include <thread>

#include <winrt/Windows.Foundation.h>
#include <winrt/Windows.Foundation.Collections.h>
#include <winrt/Windows.Media.h>
#include <winrt/Windows.Media.Control.h>
#include <winrt/Windows.Storage.Streams.h>
#include <winrt/Windows.Graphics.Imaging.h>
#include <cmath>
#include <vector>

using namespace winrt::Windows::Media::Control;
using winrt::Windows::Storage::Streams::Buffer;
using winrt::Windows::Storage::Streams::InputStreamOptions;

namespace {
std::mutex g_wakeMutex;
std::condition_variable g_wakeCv;
bool g_stop = false, g_changed = false;
std::deque<std::string> g_commands;

void Wake()
{
    {
        std::lock_guard lock(g_wakeMutex);
        g_changed = true;
    }
    g_wakeCv.notify_all();
}

struct State {
    bool available = false, playing = false;
    std::string app, title, artist, album;
    int64_t positionMs = 0, durationMs = 0;
    int shuffle = -1, repeat = -1;
    bool seek = false;
};

std::string Json(const std::string& s)
{
    std::string o = "\"";
    for (unsigned char c : s) {
        switch (c) {
        case '"': o += "\\\""; break;
        case '\\': o += "\\\\"; break;
        case '\n': o += "\\n"; break;
        case '\r': o += "\\r"; break;
        case '\t': o += "\\t"; break;
        default:
            if (c < 0x20) {
                char b[8];
                snprintf(b, sizeof b, "\\u%04x", c);
                o += b;
            } else o += static_cast<char>(c);
        }
    }
    return o + "\"";
}

std::string Base64(const uint8_t* data, size_t size)
{
    static constexpr char t[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    std::string out;
    out.reserve((size + 2) / 3 * 4);
    for (size_t i = 0; i < size; i += 3) {
        uint32_t n = uint32_t(data[i]) << 16;
        if (i + 1 < size) n |= uint32_t(data[i + 1]) << 8;
        if (i + 2 < size) n |= data[i + 2];
        out += t[(n >> 18) & 63];
        out += t[(n >> 12) & 63];
        out += i + 1 < size ? t[(n >> 6) & 63] : '=';
        out += i + 2 < size ? t[n & 63] : '=';
    }
    return out;
}

void Emit(const std::string& line)
{
    fwrite(line.data(), 1, line.size(), stdout);
    fputc('\n', stdout);
    fflush(stdout);
}

struct Subscription {
    GlobalSystemMediaTransportControlsSession session{nullptr};
    winrt::event_token props{}, playback{}, timeline{};
    void Reset()
    {
        if (session) {
            try {
                session.MediaPropertiesChanged(props);
                session.PlaybackInfoChanged(playback);
                session.TimelinePropertiesChanged(timeline);
            } catch (...) {}
        }
        session = nullptr;
    }
    void Follow(const GlobalSystemMediaTransportControlsSession& next)
    {
        if (session == next) return;
        Reset();
        session = next;
        if (!session) return;
        props = session.MediaPropertiesChanged([](auto&&, auto&&) { Wake(); });
        playback = session.PlaybackInfoChanged([](auto&&, auto&&) { Wake(); });
        timeline = session.TimelinePropertiesChanged([](auto&&, auto&&) { Wake(); });
    }
};

GlobalSystemMediaTransportControlsSession PickSession(const GlobalSystemMediaTransportControlsSessionManager& m)
{
    for (const auto& s : m.GetSessions()) {
        if (!s) continue;
        std::wstring id(s.SourceAppUserModelId());
        std::transform(id.begin(), id.end(), id.begin(), ::towlower);
        if (id.find(L"spotify") != std::wstring::npos) return s;
    }
    return m.GetCurrentSession();
}

// Hintergrund wie bei CarPlay/CabPlay: das Cover stark verwischt. Gameface hat kein Canvas und keinen Filter, darum hier
// einmal pro Titel ein kleines, verwischtes Bild (hochskaliert wirkt es wie eine grosse Unschaerfe) und die Grundfarbe
// des Covers (gewichtet nach Saettigung, Helligkeit begrenzt; dieselbe Rechnung wie CabPlay).
bool BlurArtwork(const uint8_t* data, uint32_t len, std::string& blurB64, std::string& color)
{
    using namespace winrt::Windows::Graphics::Imaging;
    using winrt::Windows::Storage::Streams::InMemoryRandomAccessStream;
    using winrt::Windows::Storage::Streams::DataWriter;
    InMemoryRandomAccessStream in;
    {
        DataWriter w(in);
        w.WriteBytes(winrt::array_view<const uint8_t>(data, data + len));
        w.StoreAsync().get();
        w.DetachStream();
    }
    in.Seek(0);
    auto dec = BitmapDecoder::CreateAsync(in).get();
    constexpr uint32_t Z = 36, N = 24, O = (Z - N) / 2;  // auf 36 verkleinern, Mitte 24x24 (wie CabPlay: 1,5-fach gezoomt)
    BitmapTransform tr;
    tr.ScaledWidth(Z); tr.ScaledHeight(Z); tr.InterpolationMode(BitmapInterpolationMode::Fant);
    auto pd = dec.GetPixelDataAsync(BitmapPixelFormat::Bgra8, BitmapAlphaMode::Ignore, tr, ExifOrientationMode::RespectExifOrientation,
        ColorManagementMode::DoNotColorManage).get();
    auto px = pd.DetachPixelData();
    if (px.size() < Z * Z * 4) return false;
    std::vector<float> img(N * N * 3), tmp(N * N * 3);
    double r = 0, g = 0, b = 0, ws = 0;
    for (uint32_t y = 0; y < N; ++y)
        for (uint32_t x = 0; x < N; ++x) {
            const uint8_t* p = &px[((y + O) * Z + x + O) * 4];
            float* q = &img[(y * N + x) * 3];
            q[0] = p[2]; q[1] = p[1]; q[2] = p[0];
            const float mx = std::max({ q[0], q[1], q[2] }), mn = std::min({ q[0], q[1], q[2] });
            const double wgt = 0.1 + (mx > 0 ? (mx - mn) / mx : 0) * (mx / 255.0);
            r += q[0] * wgt; g += q[1] * wgt; b += q[2] * wgt; ws += wgt;
        }
    // Kastenunschaerfe, 3 Durchgaenge je Richtung (Radius 2) ~ Gauss
    auto pass = [&](bool horiz) {
        for (uint32_t y = 0; y < N; ++y)
            for (uint32_t x = 0; x < N; ++x)
                for (int c = 0; c < 3; ++c) {
                    float sum = 0; int cnt = 0;
                    for (int d = -2; d <= 2; ++d) {
                        const int xx = horiz ? int(x) + d : int(x), yy = horiz ? int(y) : int(y) + d;
                        if (xx < 0 || yy < 0 || xx >= int(N) || yy >= int(N)) continue;
                        sum += img[(yy * N + xx) * 3 + c]; ++cnt;
                    }
                    tmp[(y * N + x) * 3 + c] = sum / cnt;
                }
        img.swap(tmp);
    };
    for (int i = 0; i < 3; ++i) { pass(true); pass(false); }
    std::vector<uint8_t> out(N * N * 4);
    for (uint32_t i = 0; i < N * N; ++i) {
        float* q = &img[i * 3];
        const float l = 0.299f * q[0] + 0.587f * q[1] + 0.114f * q[2];  // Saettigung 1,5 wie CabPlay
        for (int c = 0; c < 3; ++c) q[c] = std::clamp(l + (q[c] - l) * 1.5f, 0.f, 255.f);
        out[i * 4 + 0] = uint8_t(q[2]); out[i * 4 + 1] = uint8_t(q[1]); out[i * 4 + 2] = uint8_t(q[0]); out[i * 4 + 3] = 255;
    }
    InMemoryRandomAccessStream os;
    auto enc = BitmapEncoder::CreateAsync(BitmapEncoder::PngEncoderId(), os).get();
    enc.SetPixelData(BitmapPixelFormat::Bgra8, BitmapAlphaMode::Ignore, N, N, 96, 96, winrt::array_view<const uint8_t>(out));
    enc.FlushAsync().get();
    const auto sz = static_cast<uint32_t>(os.Size());
    os.Seek(0);
    Buffer buf(sz);
    auto res = os.ReadAsync(buf, sz, InputStreamOptions::None).get();
    blurB64 = Base64(res.data(), res.Length());
    // Grundfarbe: HSL mit Saettigung <= 65 %, Helligkeit 24..40 %
    double R = r / ws / 255, G = g / ws / 255, B = b / ws / 255, mx = std::max({ R, G, B }), mn = std::min({ R, G, B });
    double h = 0, sat = 0, li = (mx + mn) / 2;
    if (mx != mn) {
        const double d = mx - mn;
        sat = li > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
        h = mx == R ? (G - B) / d + (G < B ? 6 : 0) : mx == G ? (B - R) / d + 2 : (R - G) / d + 4;
        h *= 60;
    }
    char tmpc[64];
    snprintf(tmpc, sizeof tmpc, "hsl(%d,%d%%,%d%%)", int(std::lround(h)), int(std::lround(std::min(sat, 0.65) * 100)),
        int(std::lround(std::clamp(li, 0.24, 0.4) * 100)));
    color = tmpc;
    return true;
}

bool ReadArtwork(const GlobalSystemMediaTransportControlsSessionMediaProperties& props, std::string& type, std::string& b64,
                 std::string& blurB64, std::string& color)
{
    auto thumb = props.Thumbnail();
    if (!thumb) return false;
    auto stream = thumb.OpenReadAsync().get();
    if (!stream) return false;  // leere Objekte sind keine Ausnahme, sondern ein Absturz: immer pruefen
    const auto size = static_cast<uint32_t>(std::min<uint64_t>(stream.Size(), 4u << 20));
    if (!size) return false;
    Buffer buffer(size);
    auto result = stream.ReadAsync(buffer, size, InputStreamOptions::None).get();
    if (!result) return false;
    type = winrt::to_string(stream.ContentType());
    if (type.empty()) type = "image/jpeg";
    b64 = Base64(result.data(), result.Length());
    try { BlurArtwork(result.data(), result.Length(), blurB64, color); } catch (...) {}
    return true;
}

void RunCommand(const GlobalSystemMediaTransportControlsSession& s, const std::string& c)
{
    if (c == "toggle") s.TryTogglePlayPauseAsync().get();
    else if (c == "play") s.TryPlayAsync().get();
    else if (c == "pause") s.TryPauseAsync().get();
    else if (c == "next") s.TrySkipNextAsync().get();
    else if (c == "previous") s.TrySkipPreviousAsync().get();
    else if (c == "shuffle" || c == "repeat") {
        auto p = s.GetPlaybackInfo(); if (!p) return;
        if (c == "shuffle") { auto a = p.IsShuffleActive(); s.TryChangeShuffleActiveAsync(!(a && a.Value())).get(); }
        else {
            // wie Apple Music: aus -> Liste -> Titel -> aus
            using M = winrt::Windows::Media::MediaPlaybackAutoRepeatMode;
            auto r = p.AutoRepeatMode(); M cur = r ? r.Value() : M::None;
            s.TryChangeAutoRepeatModeAsync(cur == M::None ? M::List : cur == M::List ? M::Track : M::None).get();
        }
    } else if (c.rfind("seek ", 0) == 0) {
        const int64_t ms = std::atoll(c.c_str() + 5);
        auto t = s.GetTimelineProperties();
        const int64_t start = t ? t.StartTime().count() : 0; // 100-ns-Ticks
        s.TryChangePlaybackPositionAsync(start + std::max<int64_t>(0, ms) * 10000).get();
    }
}
}

int main()
{
    SetConsoleOutputCP(CP_UTF8);
    winrt::init_apartment(winrt::apartment_type::multi_threaded);

    // Befehle von der App (stdin); Ende von stdin = App weg = beenden
    std::thread([] {
        std::string line;
        while (std::getline(std::cin, line)) {
            while (!line.empty() && (line.back() == '\r' || line.back() == ' ')) line.pop_back();
            std::lock_guard lock(g_wakeMutex);
            if (line == "quit") { g_stop = true; break; }
            if (!line.empty()) g_commands.push_back(line);
            g_changed = true;
        }
        std::lock_guard lock(g_wakeMutex);
        g_stop = true;
        g_wakeCv.notify_all();
    }).detach();

    GlobalSystemMediaTransportControlsSessionManager manager{nullptr};
    winrt::event_token sessionsToken{};
    Subscription sub;
    State cur;
    bool first = true;
    std::string lastTrackKey, artKey;
    int artAttempts = 0, artId = 0;

    for (;;) {
        std::deque<std::string> commands;
        {
            std::unique_lock lock(g_wakeMutex);
            g_wakeCv.wait_for(lock, std::chrono::milliseconds(500), [] { return g_stop || g_changed || !g_commands.empty(); });
            if (g_stop) break;
            g_changed = false;
            commands.swap(g_commands);
        }
        try {
            if (!manager) {
                manager = GlobalSystemMediaTransportControlsSessionManager::RequestAsync().get();
                sessionsToken = manager.SessionsChanged([](auto&&, auto&&) { Wake(); });
            }
            auto session = PickSession(manager);
            if (session)
                for (const auto& c : commands) RunCommand(session, c);
            sub.Follow(session);

            State next;
            GlobalSystemMediaTransportControlsSessionMediaProperties props{nullptr};
            if (session) {
                props = session.TryGetMediaPropertiesAsync().get();
                auto playback = session.GetPlaybackInfo();
                auto timeline = session.GetTimelineProperties();
                // beim Titelwechsel liefert Windows manchmal leere Objekte: dann beim naechsten Durchlauf neu
                if (!props || !playback || !timeline) continue;
                next.available = true;
                next.app = winrt::to_string(session.SourceAppUserModelId());
                next.title = winrt::to_string(props.Title());
                next.artist = winrt::to_string(props.Artist());
                next.album = winrt::to_string(props.AlbumTitle());
                next.playing = playback.PlaybackStatus() == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing;
                auto ctl = playback.Controls();
                if (ctl && ctl.IsShuffleEnabled()) { auto a = playback.IsShuffleActive(); next.shuffle = a && a.Value() ? 1 : 0; }
                if (ctl && ctl.IsRepeatEnabled()) {
                    auto r = playback.AutoRepeatMode();
                    using M = winrt::Windows::Media::MediaPlaybackAutoRepeatMode;
                    next.repeat = !r || r.Value() == M::None ? 0 : r.Value() == M::Track ? 1 : 2;
                }
                next.seek = ctl && ctl.IsPlaybackPositionEnabled();
                using std::chrono::duration_cast;
                using std::chrono::milliseconds;
                auto pos = timeline.Position();
                if (next.playing) pos += winrt::clock::now() - timeline.LastUpdatedTime();  // Timeline kommt nur sporadisch
                next.durationMs = duration_cast<milliseconds>(timeline.EndTime() - timeline.StartTime()).count();
                next.positionMs = std::clamp<int64_t>(duration_cast<milliseconds>(pos).count(), 0, std::max<int64_t>(next.durationMs, 0));
            }

            const std::string trackKey = next.title + '\x1f' + next.artist + '\x1f' + next.album;
            if (trackKey != lastTrackKey) {
                lastTrackKey = trackKey;
                artAttempts = 0;
            }
            // Spotify liefert das Cover oft erst ein paar hundert ms nach dem Titelwechsel: mehrere Versuche
            if (next.available && artKey != trackKey && artAttempts < 6) {
                ++artAttempts;
                std::string type, b64, blur, color;
                try {
                    if (ReadArtwork(props, type, b64, blur, color)) {
                        artKey = trackKey;
                        ++artId;
                        Emit("{\"t\":\"art\",\"artId\":" + std::to_string(artId) + ",\"type\":" + Json(type) + ",\"data\":\"" + b64 + "\",\"blur\":\"" + blur + "\",\"color\":" + Json(color) + "}");
                    }
                } catch (...) {}
            }

            // Die App rechnet die Position selbst weiter: nur echte Spruenge melden
            const int64_t expected = cur.positionMs + (cur.playing ? 500 : 0);
            const bool seeked = std::llabs(next.positionMs - expected) > 1500;
            const bool changed = first || next.available != cur.available || next.title != cur.title || next.artist != cur.artist ||
                                 next.album != cur.album || next.playing != cur.playing || next.durationMs != cur.durationMs || seeked ||
                                 next.shuffle != cur.shuffle || next.repeat != cur.repeat || next.seek != cur.seek;
            cur = next;
            if (changed) {
                first = false;
                Emit("{\"t\":\"media\",\"available\":" + std::string(cur.available ? "true" : "false") + ",\"app\":" + Json(cur.app) +
                     ",\"title\":" + Json(cur.title) + ",\"artist\":" + Json(cur.artist) + ",\"album\":" + Json(cur.album) +
                     ",\"playing\":" + (cur.playing ? "true" : "false") + ",\"positionMs\":" + std::to_string(cur.positionMs) +
                     ",\"durationMs\":" + std::to_string(cur.durationMs) + ",\"artId\":" + std::to_string(artKey == trackKey ? artId : 0) +
                     ",\"shuffle\":" + std::to_string(cur.shuffle) + ",\"repeat\":" + std::to_string(cur.repeat) + ",\"seek\":" + (cur.seek ? "true" : "false") + "}");
            }
        } catch (const winrt::hresult_error& e) {
            fprintf(stderr, "media session error 0x%08X\n", static_cast<unsigned>(e.code().value));
            sub.Reset();
            manager = nullptr;
        }
    }
    sub.Reset();
    if (manager) try { manager.SessionsChanged(sessionsToken); } catch (...) {}
    manager = nullptr;
    winrt::uninit_apartment();
    return 0;
}
