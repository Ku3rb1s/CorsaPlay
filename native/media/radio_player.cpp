// corsaplay-radio.exe: spielt einen Internet-Radiostream ab (Windows MediaPlayer, WinRT), gesteuert von der App.
// Gameface im Spiel kann keinen Ton abspielen, deshalb laeuft das Radio als eigener kleiner Prozess neben dem Server
// (wie corsaplay-media.exe). Die Senderliste, der Lauftext (ICY) und die Cover kommen aus app/radio.js.
//
//   stdin:  eine Zeile pro Befehl
//             play <url>      Stream oeffnen und abspielen (ersetzt den laufenden)
//             stop            anhalten und Stream schliessen
//             vol <0..1>      Lautstaerke
//             gain <0..2>     Zusatzfaktor (Klang im Auto: mit dem Tempo lauter), Standard 1
//             car on|off      "Klang wie im Auto": Ton laeuft dann ueber einen AudioGraph mit Autolautsprecher-Equalizer
//                             (weniger Bass und Hoehen), leichtem Innenraum-Hall und raeumlich von vorne
//                             (Armaturenbrett); laeuft schon ein Sender, wird er mit dem neuen Klang neu geoeffnet
//             quit            beenden (Ende von stdin ebenso)
//   stdout: eine JSON-Zeile pro Aenderung
//             {"t":"radio-player","s":"opening|buffering|playing|paused|stopped|error","err":"..."}
//
// Der Player meldet sich nicht in der Windows-Mediensteuerung (CommandManager aus): so bleibt "Jetzt laeuft"
// (corsaplay-media.exe) bei Spotify & Co. und die Medientasten steuern weiter die Musik.
#include <unknwn.h>
#include <windows.h>

#include <chrono>
#include <cstdio>
#include <iostream>
#include <mutex>
#include <string>

#include <winrt/Windows.Foundation.h>
#include <winrt/Windows.Foundation.Collections.h>
#include <winrt/Windows.Foundation.Numerics.h>
#include <winrt/Windows.Media.Audio.h>
#include <winrt/Windows.Media.Core.h>
#include <winrt/Windows.Media.Effects.h>
#include <winrt/Windows.Media.MediaProperties.h>
#include <winrt/Windows.Media.Playback.h>
#include <winrt/Windows.Media.Render.h>

using namespace winrt::Windows::Media::Playback;
using namespace winrt::Windows::Media::Audio;
using winrt::Windows::Media::Core::MediaSource;
using winrt::Windows::Foundation::Uri;

namespace {
std::mutex g_out;
std::string g_last;

std::string Json(const std::string& s)
{
    std::string o;
    for (char c : s) {
        if (c == '"' || c == '\\') { o += '\\'; o += c; }
        else if (static_cast<unsigned char>(c) < 0x20) o += ' ';
        else o += c;
    }
    return o;
}

void Report(const std::string& state, const std::string& err = "")
{
    std::lock_guard lock(g_out);
    const std::string line = "{\"t\":\"radio-player\",\"s\":\"" + state + "\"" + (err.empty() ? "" : ",\"err\":\"" + Json(err) + "\"") + "}";
    if (line == g_last) return;
    g_last = line;
    std::fputs((line + "\n").c_str(), stdout);
    std::fflush(stdout);
}

std::wstring Wide(const std::string& s)
{
    if (s.empty()) return {};
    const int n = MultiByteToWideChar(CP_UTF8, 0, s.data(), static_cast<int>(s.size()), nullptr, 0);
    std::wstring w(n, L'\0');
    MultiByteToWideChar(CP_UTF8, 0, s.data(), static_cast<int>(s.size()), w.data(), n);
    return w;
}

// "Klang wie im Auto": AudioGraph mit Stream-Eingang -> Equalizer -> Hall -> Lautsprecher
struct CarGraph {
    AudioGraph graph{ nullptr };
    MediaSourceAudioInputNode in{ nullptr };
    AudioSubmixNode sub{ nullptr };
    AudioDeviceOutputNode out{ nullptr };
    void Close()
    {
        try { if (graph) { graph.Stop(); graph.Close(); } } catch (...) {}
        graph = nullptr; in = nullptr; sub = nullptr; out = nullptr;
    }
};

// Autolautsprecher: Bass und Hoehen abgesenkt, Mitten etwas praesenter (Gain linear, 0,126 bis 7,94)
void Equalize(EqualizerEffectDefinition const& eq)
{
    const double f[4] = { 90, 400, 2600, 9000 }, g[4] = { 0.45, 0.9, 1.25, 0.35 }, b[4] = { 1.5, 1.2, 1.4, 1.8 };
    auto bands = eq.Bands();
    for (uint32_t i = 0; i < bands.Size() && i < 4; i++) {
        bands.GetAt(i).FrequencyCenter(f[i]); bands.GetAt(i).Gain(g[i]); bands.GetAt(i).Bandwidth(b[i]);
    }
}

std::string OpenCar(CarGraph& c, const std::string& url, double gain)
{
    AudioGraphSettings settings(winrt::Windows::Media::Render::AudioRenderCategory::Media);
    auto gr = AudioGraph::CreateAsync(settings).get();
    if (gr.Status() != AudioGraphCreationStatus::Success) return "AudioGraph nicht verfuegbar";
    c.graph = gr.Graph();
    auto orr = c.graph.CreateDeviceOutputNodeAsync().get();
    if (orr.Status() != AudioDeviceNodeCreationStatus::Success) return "Audioausgabe nicht verfuegbar";
    c.out = orr.DeviceOutputNode();
    auto src = MediaSource::CreateFromUri(Uri(winrt::hstring(Wide(url))));
    // Stream vorab oeffnen, mit Zeitlimit: sonst haengt ein toter Sender den Helfer minutenlang auf
    using namespace std::chrono_literals;
    using winrt::Windows::Foundation::AsyncStatus;
    auto op = src.OpenAsync();
    if (op.wait_for(12s) != AsyncStatus::Completed) { try { op.Cancel(); } catch (...) {} return "Sender nicht erreichbar"; }
    auto nop = c.graph.CreateMediaSourceAudioInputNodeAsync(src);
    if (nop.wait_for(12s) != AsyncStatus::Completed) { try { nop.Cancel(); } catch (...) {} return "Sender nicht erreichbar"; }
    CreateMediaSourceAudioInputNodeResult ir = nop.GetResults();
    if (ir.Status() != MediaSourceAudioInputNodeCreationStatus::Success) {
        char b[96];
        std::snprintf(b, sizeof b, "Sender nicht erreichbar (%d, 0x%08X)", static_cast<int>(ir.Status()), static_cast<unsigned>(ir.ExtendedError().value));
        return b;
    }
    c.in = ir.Node();
    EqualizerEffectDefinition eq(c.graph); Equalize(eq);
    ReverbEffectDefinition rv(c.graph);
    rv.WetDryMix(12); rv.DecayTime(0.35); rv.RoomSize(8); rv.Density(80);
    c.in.EffectDefinitions().Append(eq);
    c.in.EffectDefinitions().Append(rv);
    c.in.OutgoingGain(gain);
    // raeumlich: Quelle vorne, etwas tiefer und zur Mitte versetzt (Armaturenbrett), Hoerer am Fahrerplatz.
    // Raumklang braucht Mono: der Sender laeuft dafuer ueber einen Mono-Zwischenmischer mit Emitter. Geht das auf
    // dem Geraet nicht, direkt (Stereo) mit Equalizer und Hall.
    try {
        AudioNodeEmitter em(AudioNodeEmitterShape::CreateOmnidirectional(), AudioNodeEmitterDecayModel::CreateCustom(1, 1),
            AudioNodeEmitterSettings::None);
        em.Position({ 0.25f, -0.35f, -0.9f });
        auto mono = winrt::Windows::Media::MediaProperties::AudioEncodingProperties::CreatePcm(c.graph.EncodingProperties().SampleRate(), 1, 32);
        mono.Subtype(L"Float");
        auto sub = c.graph.CreateSubmixNode(mono, em);
        c.in.AddOutgoingConnection(sub);
        sub.AddOutgoingConnection(c.out);
        c.sub = sub;
    } catch (winrt::hresult_error const& e) {
        std::fprintf(stderr, "[radio] ohne Raumklang: 0x%08X\n", static_cast<unsigned>(e.code().value));
        c.in.AddOutgoingConnection(c.out);
    }
    c.graph.UnrecoverableErrorOccurred([](AudioGraph const&, auto&&) { Report("error", "Audioausgabe unterbrochen"); });
    c.graph.Start();
    return "";
}
} // namespace

int main()
{
    SetConsoleOutputCP(CP_UTF8);
    winrt::init_apartment(winrt::apartment_type::multi_threaded);

    MediaPlayer player;
    player.CommandManager().IsEnabled(false); // nicht in der Windows-Mediensteuerung
    player.AudioCategory(MediaPlayerAudioCategory::Media);
    player.AutoPlay(false);
    bool active = false; // ein Stream ist gewaehlt (fuer "stopped" nach Stop nicht "paused" melden)
    bool car = false;
    double vol = 1, gain = 1;
    std::string url;
    CarGraph cg;

    player.PlaybackSession().PlaybackStateChanged([&](MediaPlaybackSession const& s, auto&&) {
        if (!active || car) return;
        switch (s.PlaybackState()) {
            case MediaPlaybackState::Opening: Report("opening"); break;
            case MediaPlaybackState::Buffering: Report("buffering"); break;
            case MediaPlaybackState::Playing: Report("playing"); break;
            case MediaPlaybackState::Paused: Report("paused"); break;
            default: break;
        }
    });
    player.MediaFailed([&](MediaPlayer const&, MediaPlayerFailedEventArgs const& e) {
        active = false;
        Report("error", winrt::to_string(e.ErrorMessage()));
    });

    auto level = [&] { double v = vol * gain; return v < 0 ? 0 : v > 1.6 ? 1.6 : v; };
    auto stopAll = [&] {
        try { player.Pause(); player.Source(nullptr); } catch (...) {}
        cg.Close();
    };
    auto start = [&] {
        stopAll();
        active = true;
        Report("opening");
        if (car) {
            const std::string err = OpenCar(cg, url, level());
            if (!err.empty()) { cg.Close(); active = false; Report("error", err); }
            else Report("playing");
        } else {
            player.Volume(level() > 1 ? 1 : level());
            player.Source(MediaSource::CreateFromUri(Uri(winrt::hstring(Wide(url)))));
            player.Play();
        }
    };

    std::string line;
    while (std::getline(std::cin, line)) {
        while (!line.empty() && (line.back() == '\r' || line.back() == ' ')) line.pop_back();
        try {
            if (line == "quit") break;
            if (line.rfind("play ", 0) == 0) {
                url = line.substr(5);
                start();
            } else if (line == "stop") {
                active = false;
                stopAll();
                Report("stopped");
            } else if (line.rfind("vol ", 0) == 0 || line.rfind("gain ", 0) == 0) {
                double v = std::atof(line.c_str() + (line[0] == 'v' ? 4 : 5));
                if (line[0] == 'v') vol = v < 0 ? 0 : v > 1 ? 1 : v; else gain = v < 0 ? 0 : v > 2 ? 2 : v;
                if (cg.in) cg.in.OutgoingGain(level());
                player.Volume(level() > 1 ? 1 : level());
            } else if (line == "car on" || line == "car off") {
                const bool want = line == "car on";
                if (want != car) { car = want; if (active && !url.empty()) start(); }
            }
        } catch (winrt::hresult_error const& e) {
            active = false;
            Report("error", winrt::to_string(e.message()));
        } catch (...) {
            active = false;
            Report("error", "unbekannter Fehler");
        }
    }
    try { stopAll(); player.Close(); } catch (...) {}
    winrt::uninit_apartment();
    return 0;
}
