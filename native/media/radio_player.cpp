// corsaplay-radio.exe: spielt einen Internet-Radiostream ab (Windows MediaPlayer, WinRT), gesteuert von der App.
// Gameface im Spiel kann keinen Ton abspielen, deshalb laeuft das Radio als eigener kleiner Prozess neben dem Server
// (wie corsaplay-media.exe). Die Senderliste, der Lauftext (ICY) und die Cover kommen aus app/radio.js.
//
//   stdin:  eine Zeile pro Befehl
//             play <url>      Stream oeffnen und abspielen (ersetzt den laufenden)
//             stop            anhalten und Stream schliessen
//             vol <0..1>      Lautstaerke
//             quit            beenden (Ende von stdin ebenso)
//   stdout: eine JSON-Zeile pro Aenderung
//             {"t":"radio-player","s":"opening|buffering|playing|paused|stopped|error","err":"..."}
//
// Der Player meldet sich nicht in der Windows-Mediensteuerung (CommandManager aus): so bleibt "Jetzt laeuft"
// (corsaplay-media.exe) bei Spotify & Co. und die Medientasten steuern weiter die Musik.
#include <unknwn.h>
#include <windows.h>

#include <cstdio>
#include <iostream>
#include <mutex>
#include <string>

#include <winrt/Windows.Foundation.h>
#include <winrt/Windows.Media.Core.h>
#include <winrt/Windows.Media.Playback.h>

using namespace winrt::Windows::Media::Playback;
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

    player.PlaybackSession().PlaybackStateChanged([&](MediaPlaybackSession const& s, auto&&) {
        if (!active) return;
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

    std::string line;
    while (std::getline(std::cin, line)) {
        while (!line.empty() && (line.back() == '\r' || line.back() == ' ')) line.pop_back();
        try {
            if (line == "quit") break;
            if (line.rfind("play ", 0) == 0) {
                const std::string url = line.substr(5);
                active = true;
                Report("opening");
                player.Source(MediaSource::CreateFromUri(Uri(winrt::hstring(Wide(url)))));
                player.Play();
            } else if (line == "stop") {
                active = false;
                player.Pause();
                player.Source(nullptr);
                Report("stopped");
            } else if (line.rfind("vol ", 0) == 0) {
                double v = std::atof(line.c_str() + 4);
                player.Volume(v < 0 ? 0 : v > 1 ? 1 : v);
            }
        } catch (winrt::hresult_error const& e) {
            active = false;
            Report("error", winrt::to_string(e.message()));
        } catch (...) {
            active = false;
            Report("error", "unbekannter Fehler");
        }
    }
    try { player.Pause(); player.Source(nullptr); player.Close(); } catch (...) {}
    winrt::uninit_apartment();
    return 0;
}
