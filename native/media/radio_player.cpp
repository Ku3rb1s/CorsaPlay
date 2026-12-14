// corsaplay-radio.exe: spielt einen Internet-Radiostream ab (Windows MediaPlayer, WinRT), gesteuert von der App.
// Gameface im Spiel kann keinen Ton abspielen, deshalb laeuft das Radio als eigener kleiner Prozess neben dem Server
// (wie corsaplay-media.exe). Die Senderliste, der Lauftext (ICY) und die Cover kommen aus app/radio.js.
//
//   stdin:  eine Zeile pro Befehl
//             play <url>      Stream oeffnen und abspielen (ersetzt den laufenden)
//             stop            anhalten und Stream schliessen
//             vol <0..1>      Lautstaerke
//             gain <0..2>     Zusatzfaktor (Klang im Auto: mit dem Tempo lauter), Standard 1
//             car on|off      "Klang wie im Auto": Ton laeuft dann ueber einen AudioGraph wie eine Auto-Anlage: der
//                             Stereo-Sender wird auf virtuelle Lautsprecher um den Fahrerplatz verteilt (Tueren vorne mit
//                             Bass und Mitten, Hochtoener im Armaturenbrett, Mitte, hinten leiser und spaeter, Bass ohne
//                             Richtung), jeder raeumlich (HRTF) mit Abstand, dazu Innenraum-Hall; laeuft schon ein Sender,
//                             wird er mit dem neuen Klang neu geoeffnet
//             seat left|right Fahrerplatz (Rechtslenker: rechts), spiegelt die Lautsprecher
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
#include <cmath>
#include <string>
#include <vector>

#include <winrt/Windows.Foundation.h>
#include <winrt/Windows.Foundation.Collections.h>
#include <winrt/Windows.Foundation.Numerics.h>
#include <winrt/Windows.Media.h>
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

// Zugriff auf die Bytes eines AudioBuffers (COM, wie in den Windows-Beispielen)
struct __declspec(uuid("5b0d3235-4dba-4d44-865e-8f1d0e4fd04d")) __declspec(novtable) IMemoryBufferByteAccess : ::IUnknown {
    virtual HRESULT __stdcall GetBuffer(uint8_t** value, uint32_t* capacity) = 0;
};

// Filter zweiter Ordnung (RBJ-Kochbuch): Tiefpass, Hochpass
struct Biquad {
    float b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, z1 = 0, z2 = 0;
    void Set(bool high, double fs, double f, double q = 0.707)
    {
        const double w = 6.283185307179586 * f / fs, c = std::cos(w), al = std::sin(w) / (2 * q), a0 = 1 + al;
        const double n0 = high ? (1 + c) / 2 : (1 - c) / 2, n1 = high ? -(1 + c) : 1 - c;
        b0 = float(n0 / a0); b1 = float(n1 / a0); b2 = float(n0 / a0); a1 = float(-2 * c / a0); a2 = float((1 - al) / a0);
    }
    float Run(float x) { const float y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y; return y; }
};

// Ein virtueller Lautsprecher im Auto: Quelle (L, R oder Mitte), Filter, Pegel, Verzoegerung, Platz im Innenraum
struct Speaker {
    int src;           // 0 = links, 1 = rechts, 2 = Mitte (L+R)/2
    float level;
    Biquad hp, lp;
    bool useHp, useLp;
    std::vector<float> delay; size_t dpos = 0;
    AudioFrameInputNode node{ nullptr };
};

// "Klang wie im Auto": AudioGraph mit Stream-Eingang -> Equalizer -> (Aufteilung auf die Lautsprecher) -> Hall -> Ausgabe
struct CarGraph {
    AudioGraph graph{ nullptr };
    MediaSourceAudioInputNode in{ nullptr };
    AudioSubmixNode sub{ nullptr };
    AudioDeviceOutputNode out{ nullptr };
    AudioFrameOutputNode tap{ nullptr };
    std::vector<Speaker> spk;
    int quanta = 0; float peak = 0;
    void Close()
    {
        try { if (graph) { graph.Stop(); graph.Close(); } } catch (...) {}
        graph = nullptr; in = nullptr; sub = nullptr; out = nullptr; tap = nullptr; spk.clear();
    }
    // je Takt (10 ms): Stereo vom Sender holen, auf die Lautsprecher verteilen
    void Process()
    {
        using winrt::Windows::Media::AudioBufferAccessMode;
        if (!tap) return;
        auto fr = tap.GetFrame();
        std::vector<float> L, R;
        {
            auto buf = fr.LockBuffer(AudioBufferAccessMode::Read);
            auto ref = buf.CreateReference();
            uint8_t* d = nullptr; uint32_t cap = 0;
            ref.as<IMemoryBufferByteAccess>()->GetBuffer(&d, &cap);
            const uint32_t ch = graph.EncodingProperties().ChannelCount(), n = ch ? buf.Length() / (4 * ch) : 0;
            if (!n || !d) return;
            const float* s = reinterpret_cast<const float*>(d);
            L.resize(n); R.resize(n);
            for (uint32_t i = 0; i < n; i++) { L[i] = s[i * ch]; R[i] = ch > 1 ? s[i * ch + 1] : s[i * ch]; }
        }
        const uint32_t n = static_cast<uint32_t>(L.size());
        // einmal nach ca. 5 s ins Protokoll: laeuft Ton durch die Lautsprecher (Pegel > 0)?
        if (quanta <= 500) { for (uint32_t i = 0; i < n; i++) peak = (std::max)(peak, std::fabs(L[i])); if (++quanta == 500) std::fprintf(stderr, "[radio] Auto-Klang: %u Lautsprecher, Pegel %.3f\n", static_cast<unsigned>(spk.size()), peak); }
        for (auto& sp : spk) {
            winrt::Windows::Media::AudioFrame of(n * 4);
            {
                auto ob = of.LockBuffer(AudioBufferAccessMode::Write);
                auto oref = ob.CreateReference();
                uint8_t* od = nullptr; uint32_t ocap = 0;
                oref.as<IMemoryBufferByteAccess>()->GetBuffer(&od, &ocap);
                float* o = reinterpret_cast<float*>(od);
                for (uint32_t i = 0; i < n; i++) {
                    float x = sp.src == 0 ? L[i] : sp.src == 1 ? R[i] : (L[i] + R[i]) * 0.5f;
                    if (sp.useHp) x = sp.hp.Run(x);
                    if (sp.useLp) x = sp.lp.Run(x);
                    if (!sp.delay.empty()) { const float y = sp.delay[sp.dpos]; sp.delay[sp.dpos] = x; sp.dpos = (sp.dpos + 1) % sp.delay.size(); x = y; }
                    o[i] = x * sp.level;
                }
                ob.Length(n * 4);
            }
            sp.node.AddFrame(of);
        }
    }
};

// Autolautsprecher: Bass und Hoehen abgesenkt, Mitten etwas praesenter (Gain linear, 0,126 bis 7,94)
void Equalize(EqualizerEffectDefinition const& eq)
{
    const double f[4] = { 90, 400, 2600, 11000 }, g[4] = { 0.8, 0.92, 1.18, 0.55 }, b[4] = { 1.5, 1.2, 1.4, 1.8 };
    auto bands = eq.Bands();
    for (uint32_t i = 0; i < bands.Size() && i < 4; i++) {
        bands.GetAt(i).FrequencyCenter(f[i]); bands.GetAt(i).Gain(g[i]); bands.GetAt(i).Bandwidth(b[i]);
    }
}

// Lautsprecher wie in einem Mittelklasse-Auto, Hoerer am Fahrerplatz (Linkslenker; seat right spiegelt).
// Koordinaten in Metern vom Kopf des Fahrers: x rechts, y oben, z hinten (vorne = -z)
bool SetupSpeakers(CarGraph& c, bool seatRight)
{
    using winrt::Windows::Media::MediaProperties::AudioEncodingProperties;
    const double fs = c.graph.EncodingProperties().SampleRate();
    auto mono = AudioEncodingProperties::CreatePcm(static_cast<uint32_t>(fs), 1, 32);
    mono.Subtype(L"Float");
    struct Def { int src; float level; float x, y, z; double hp, lp; double delayMs; bool spatial; };
    const Def defs[] = {
        { 0, 1.00f, -0.45f, -0.55f, -0.45f, 70, 3500, 0, true },   // Tuer vorne links (Tief-/Mitteltoener)
        { 1, 1.00f,  1.00f, -0.55f, -0.45f, 70, 3500, 0, true },   // Tuer vorne rechts
        { 0, 0.75f, -0.50f,  0.05f, -0.80f, 2800, 0, 0, true },    // Hochtoener A-Saeule links
        { 1, 0.75f,  0.95f,  0.05f, -0.80f, 2800, 0, 0, true },    // Hochtoener A-Saeule rechts
        { 2, 0.45f,  0.30f, -0.05f, -0.95f, 250, 6000, 0, true },  // Mitte im Armaturenbrett
        { 0, 0.50f, -0.50f, -0.25f,  1.05f, 90, 7000, 7, true },   // hinten links (leiser, etwas spaeter)
        { 1, 0.50f,  1.00f, -0.25f,  1.05f, 90, 7000, 7, true },   // hinten rechts
        { 2, 0.85f,  0, 0, 0, 0, 110, 0, false },                  // Bass (Tieftoener unter dem Sitz/Kofferraum, ohne Richtung)
    };
    for (const Def& d : defs) {
        Speaker sp;
        sp.src = d.src; sp.level = d.level;
        sp.useHp = d.hp > 0; sp.useLp = d.lp > 0;
        if (sp.useHp) sp.hp.Set(true, fs, d.hp);
        if (sp.useLp) sp.lp.Set(false, fs, d.lp);
        if (d.delayMs > 0) sp.delay.assign(static_cast<size_t>(fs * d.delayMs / 1000), 0.0f);
        if (d.spatial) {
            AudioNodeEmitter em(AudioNodeEmitterShape::CreateOmnidirectional(), AudioNodeEmitterDecayModel::CreateNatural(0.3, 1.0, 0.9, 6.0),
                AudioNodeEmitterSettings::None);
            em.Position({ seatRight ? 0.55f - d.x : d.x, d.y, d.z });
            sp.node = c.graph.CreateFrameInputNode(mono, em);
        } else {
            sp.node = c.graph.CreateFrameInputNode(mono);
        }
        sp.node.AddOutgoingConnection(c.out);
        sp.node.Start();
        c.spk.push_back(std::move(sp));
    }
    c.tap = c.graph.CreateFrameOutputNode();
    c.in.AddOutgoingConnection(c.tap);
    c.graph.QuantumStarted([&c](AudioGraph const&, auto&&) { try { c.Process(); } catch (...) {} });
    return true;
}

std::string OpenCar(CarGraph& c, const std::string& url, double gain, bool seatRight)
{
    AudioGraphSettings settings(winrt::Windows::Media::Render::AudioRenderCategory::Media);
    // Raumklang (HRTF) gibt es in Windows nur mit 48 kHz: den Graphen fest darauf stellen, Windows rechnet fuer das Geraet um
    // (ohne das scheiterten die Emitter mit 0x88960005, wenn die Ausgabe z. B. mit 44,1 oder 96 kHz laeuft)
    auto enc = winrt::Windows::Media::MediaProperties::AudioEncodingProperties::CreatePcm(48000, 2, 32);
    enc.Subtype(L"Float");
    settings.EncodingProperties(enc);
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
    c.in.EffectDefinitions().Append(eq);
    c.in.OutgoingGain(gain);
    // Innenraum: kurzer, dichter Hall auf der fertigen Mischung (kleiner Raum, viele fruehe Reflexionen)
    ReverbEffectDefinition rv(c.graph);
    rv.WetDryMix(14); rv.DecayTime(0.3); rv.RoomSize(6); rv.Density(90); rv.ReflectionsDelay(3); rv.ReverbDelay(5);
    // 1) wie eine Auto-Anlage: mehrere Lautsprecher um den Fahrer
    try {
        SetupSpeakers(c, seatRight);
        c.out.EffectDefinitions().Append(rv);
        c.graph.UnrecoverableErrorOccurred([](AudioGraph const&, auto&&) { Report("error", "Audioausgabe unterbrochen"); });
        c.graph.Start();
        return "";
    } catch (winrt::hresult_error const& e) {
        std::fprintf(stderr, "[radio] ohne Lautsprecher-Aufteilung: 0x%08X\n", static_cast<unsigned>(e.code().value));
        for (auto& sp : c.spk) { try { sp.node.Close(); } catch (...) {} }
        c.spk.clear();
        if (c.tap) { try { c.in.RemoveOutgoingConnection(c.tap); } catch (...) {} c.tap = nullptr; }
    }
    // 2) sonst wie bisher: eine Quelle vorne
    c.in.EffectDefinitions().Append(rv);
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
    bool car = false, seatRight = false;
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
            const std::string err = OpenCar(cg, url, level(), seatRight);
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
            } else if (line == "seat left" || line == "seat right") {
                const bool want = line == "seat right";
                if (want != seatRight) { seatRight = want; if (car && active && !url.empty()) start(); }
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
