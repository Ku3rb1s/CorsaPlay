cmake_minimum_required(VERSION 3.20)
project(CorsaPlayNative LANGUAGES CXX)

if(NOT CMAKE_SIZEOF_VOID_P EQUAL 8)
  message(FATAL_ERROR "AC EVO ist 64-bit - bitte mit '-A x64' konfigurieren.")
endif()

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
# Statische CRT: keine VC++-Redistributable im Spielordner noetig
set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")

set(COMMON_DEFS WIN32_LEAN_AND_MEAN NOMINMAX UNICODE _UNICODE _CRT_SECURE_NO_WARNINGS)
set(COMMON_OPTS /W4 /utf-8 /EHsc /permissive-)

# Bruecke als statische Bibliothek: die DLL und das Testprogramm nutzen denselben Code
add_library(corsaplay_core STATIC
  src/log.cpp
  src/config.cpp
  src/iat.cpp
  src/ws_client.cpp
  src/ws_bridge.cpp
  src/rtti.cpp
  src/resource_hook.cpp
  src/car_light.cpp
  src/launcher_start.cpp)
target_include_directories(corsaplay_core PUBLIC src)
target_compile_definitions(corsaplay_core PUBLIC ${COMMON_DEFS})
target_compile_options(corsaplay_core PRIVATE ${COMMON_OPTS})
target_link_libraries(corsaplay_core PUBLIC ws2_32 shell32 ole32)

# Die DLL heisst version.dll: AC EVO importiert VERSION.dll und laedt sie aus dem Spielordner.
# Alle 17 Funktionen werden an die echte version.dll aus System32 weitergereicht.
add_library(corsaplay_native SHARED
  src/dllmain.cpp
  src/version_proxy.cpp
  src/version.def
  src/corsaplay.rc)
set_target_properties(corsaplay_native PROPERTIES OUTPUT_NAME version)
target_compile_options(corsaplay_native PRIVATE ${COMMON_OPTS})
target_link_libraries(corsaplay_native PRIVATE corsaplay_core)

# Testprogramm: spielt cohtml nach (Listener mit derselben vtable) und prueft Bruecke und IAT-Suche
add_executable(bridge_test test/bridge_test.cpp)
target_compile_options(bridge_test PRIVATE ${COMMON_OPTS})
target_link_libraries(bridge_test PRIVATE corsaplay_core)

# Musik: "Was laeuft gerade" ueber die Windows Media Session, als Helfer-Prozess fuer die App (stdin/stdout JSON)
add_executable(corsaplay-media media/media_helper.cpp)
target_compile_definitions(corsaplay-media PRIVATE ${COMMON_DEFS})
target_compile_options(corsaplay-media PRIVATE /W3 /utf-8 /EHsc /permissive- /await:strict)
target_link_libraries(corsaplay-media PRIVATE windowsapp)

# CorsaPlay.exe: Starter mit Symbol im Infobereich (Server unsichtbar, wartet auf AC EVO, Autostart, Einbinden)
add_executable(corsaplay_launcher WIN32 launcher/launcher.cpp launcher/launcher.rc)
set_target_properties(corsaplay_launcher PROPERTIES OUTPUT_NAME CorsaPlay)
target_compile_definitions(corsaplay_launcher PRIVATE ${COMMON_DEFS})
target_compile_options(corsaplay_launcher PRIVATE ${COMMON_OPTS})
target_link_options(corsaplay_launcher PRIVATE /MANIFEST:NO)
target_link_libraries(corsaplay_launcher PRIVATE ws2_32 shell32 ole32 advapi32 user32 gdiplus dwmapi)

# Radio: spielt Internet-Radiostreams ab (Gameface im Spiel kann keinen Ton), gesteuert von app/radio.js
add_executable(corsaplay-radio media/radio_player.cpp)
target_compile_definitions(corsaplay-radio PRIVATE ${COMMON_DEFS})
target_compile_options(corsaplay-radio PRIVATE /W3 /utf-8 /EHsc /permissive- /await:strict)
target_link_libraries(corsaplay-radio PRIVATE windowsapp)

add_executable(start_test test/start_test.cpp)
target_link_libraries(start_test PRIVATE corsaplay_core)
