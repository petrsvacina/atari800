#!/usr/bin/env python3
"""Locale/routing regressions for the statically built portal."""
from html.parser import HTMLParser
import json
import unittest
from unittest.mock import patch
from urllib.parse import urljoin, urlparse, parse_qs

import build_portal as portal


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__(convert_charrefs=True)
        self.elements = []
        self.messages = ""
        self.in_messages = False
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.elements.append((tag, attrs))
        if tag == "script" and attrs.get("id") == "portal-messages":
            self.in_messages = True

    def handle_endtag(self, tag):
        if tag == "script":
            self.in_messages = False

    def handle_data(self, data):
        if self.in_messages:
            self.messages += data


class PortalTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.games = portal.load_games()

    def test_classic_archon_delivers_live_board_panels_inside_the_screen(self):
        root = portal.ROOT / "dist" / "hry" / "archon"
        page = Page((root / "index.html").read_text())
        scripts = [attrs.get("src", "") for tag, attrs in page.elements if tag == "script"]
        self.assertIn("board-panels.js?v=20261127-panels1", scripts)
        self.assertLess(scripts.index("board-panels.js?v=20261127-panels1"), scripts.index("game.js?v=20261127-panels1"))
        self.assertEqual((root / "board-panels.js").read_bytes(), (portal.ROOT / "archon/board-panels.js").read_bytes())
        ids = [attrs.get("id") for tag, attrs in page.elements]
        for name in ("board-spells", "board-info", "unit-panel", "magic-panel", "game-controls", "game-tools"):
            self.assertEqual(ids.count(name), 1)

    def test_both_locales_resolve_every_asset_and_game_link(self):
        for language, directory in (("cs", ""), ("en", "en/")):
            html = portal.render_portal(self.games, language)
            page = Page(html)
            base = "https://atari800.gmork.cz/" + directory
            self.assertNotIn("{{", html)
            self.assertIn(("html", {"lang": language}), page.elements)
            ids = [a["data-game"] for tag, a in page.elements if "data-game" in a]
            self.assertEqual(ids, [g["id"] for g in self.games])
            for tag, attrs in page.elements:
                link = attrs.get("src") or (attrs.get("href") if tag in ("a", "link") else None)
                if not link or link.startswith("#"):
                    continue
                url = urlparse(urljoin(base, link))
                if url.netloc != "atari800.gmork.cz":
                    continue
                file = portal.ROOT / "dist" / url.path.lstrip("/")
                if url.path.endswith("/"):
                    file /= "index.html"
                self.assertTrue(file.is_file(), (language, link, file))
                if tag == "a" and url.path.startswith("/hry/"):
                    self.assertEqual(parse_qs(url.query), {"lang": ["en"]} if language == "en" else {})

    def test_canonical_alternates_and_language_switch(self):
        for language, suffix in (("cs", ""), ("en", "en/")):
            page = Page(portal.render_portal(self.games, language))
            canonical = [a["href"] for tag, a in page.elements if tag == "link" and a.get("rel") == "canonical"]
            self.assertEqual(canonical, ["https://atari800.gmork.cz/" + suffix])
            alternates = {a["hreflang"]: a["href"] for tag, a in page.elements if tag == "link" and a.get("rel") == "alternate"}
            self.assertEqual(alternates, {"cs": "https://atari800.gmork.cz/", "en": "https://atari800.gmork.cz/en/", "x-default": "https://atari800.gmork.cz/"})
            selected = [a for tag, a in page.elements if a.get("aria-current") == "page"]
            self.assertEqual(len(selected), 1)
            self.assertEqual(selected[0]["lang"], language)

    def test_runtime_strings_follow_the_page_language(self):
        total = len(self.games)
        for language, expected in (("cs", f"Zobrazeno: 1 z {total}"), ("en", f"Showing 1 of {total}")):
            page = Page(portal.render_portal(self.games, language))
            messages = json.loads(page.messages)
            self.assertEqual(messages["shown"].format(visible=1, total=total), expected)
            self.assertEqual(set(messages), set(portal.CLIENT_MESSAGES))

    def test_adding_a_game_requires_its_english_translation(self):
        with self.assertRaisesRegex(ValueError, "Translate every game"):
            portal.load_locale("en", self.games + [{"id": "new-game"}])

    def test_translated_text_cannot_terminate_the_message_script(self):
        locale = portal.load_locale("en", self.games)
        locale["play"] = "</script><img src=x> {title}"
        with patch.object(portal, "load_locale", return_value=locale):
            html = portal.render_portal(self.games, "en")
        self.assertNotIn("</script><img", html)
        self.assertEqual(json.loads(Page(html).messages)["play"], locale["play"])

    def test_neverending_story_publishes_only_runtime_and_uses_shared_manual(self):
        root = portal.ROOT / "dist" / "hry" / "neverending-story"
        self.assertEqual({p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_file()},
                         {"index.html", "style.css", "game.js", "assets/data.js", "assets/audio.js", "assets/loading.png", "assets/logo.svg"})
        page = Page((root / "index.html").read_text())
        self.assertIn(("body", {"data-portal-home": "../../"}), page.elements)
        back = next(attrs for tag, attrs in page.elements if attrs.get("id") == "back")
        manual = next(attrs for tag, attrs in page.elements if attrs.get("id") == "manual")
        base = "https://atari800.gmork.cz/hry/neverending-story/"
        self.assertEqual(urljoin(base, back["href"]), "https://atari800.gmork.cz/")
        self.assertEqual(urljoin(base, manual["href"]), "https://atari800.gmork.cz/manuals/neverending-story-cs.pdf")
        for tag, attrs in page.elements:
            resource = attrs.get("src") or (attrs.get("href") if tag == "link" else None)
            if resource:
                self.assertTrue((root / urlparse(resource).path).is_file(), resource)

    def test_shift_publishes_runtime_with_versioned_assets_and_embedded_navigation(self):
        root = portal.ROOT / "dist" / "hry" / "shift"
        self.assertEqual({p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_file()},
                         {"index.html", "style.css", "game.js", "assets/data.js", "assets/audio.js", "assets/logo.png"})
        page = Page((root / "index.html").read_text())
        self.assertIn(("body", {"data-portal-home": "../../"}), page.elements)
        back = next(attrs for tag, attrs in page.elements if attrs.get("id") == "back")
        self.assertEqual(urljoin("https://atari800.gmork.cz/hry/shift/", back["href"]), "https://atari800.gmork.cz/")
        resources = [attrs.get("src") or attrs.get("href") for tag, attrs in page.elements if tag in ("script", "link", "img")]
        for filename in ("style.css", "game.js", "assets/data.js", "assets/audio.js", "assets/logo.png"):
            self.assertTrue(any(url and url.startswith(filename + "?v=") for url in resources), filename)

    def test_fred_publishes_native_audio_modules_and_embedded_navigation(self):
        root = portal.ROOT / "dist" / "hry" / "fred"
        self.assertEqual({p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_file()},
                         {"index.html", "style.css", "game.js", "sound.mjs", "sound-worklet.mjs",
                          "assets/data.js", "assets/audio.js", "assets/logo.png", "assets/title.png", "assets/ending.png"})
        page = Page((root / "index.html").read_text())
        self.assertIn(("body", {"data-portal-home": "../../"}), page.elements)
        back = next(attrs for tag, attrs in page.elements if attrs.get("id") == "back")
        self.assertEqual(urljoin("https://atari800.gmork.cz/hry/fred/", back["href"]), "https://atari800.gmork.cz/")
        resources = [attrs.get("src") or attrs.get("href") for tag, attrs in page.elements if tag in ("script", "link", "img")]
        for filename in ("style.css", "game.js", "assets/data.js", "assets/audio.js", "assets/logo.png", "assets/title.png"):
            self.assertTrue(any(url and url.startswith(filename + "?v=") for url in resources), filename)

    def test_fractalus_publishes_bundle_worklet_and_embedded_navigation(self):
        root = portal.ROOT / "dist" / "hry" / "rescue-on-fractalus"
        self.assertEqual({p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_file()},
                         {"index.html", "style.css", "game.js", "sound.mjs", "sound-worklet.mjs",
                          "assets/logo.png", "assets/title.png"})
        page = Page((root / "index.html").read_text())
        self.assertIn(("body", {"data-portal-home": "../../"}), page.elements)
        back = next(attrs for tag, attrs in page.elements if attrs.get("id") == "back")
        self.assertEqual(urljoin("https://atari800.gmork.cz/hry/rescue-on-fractalus/", back["href"]),
                         "https://atari800.gmork.cz/")
        resources = [attrs.get("src") or attrs.get("href") for tag, attrs in page.elements if tag in ("script", "link", "img")]
        for filename in ("style.css", "game.js", "assets/logo.png", "assets/title.png"):
            self.assertTrue(any(url and url.startswith(filename + "?v=") for url in resources), filename)
        self.assertIn("import { Wave } from './sound.mjs'", (root / "sound-worklet.mjs").read_text())

    def test_robbo_publishes_only_the_browser_runtime(self):
        root = portal.ROOT / "dist" / "hry" / "robbo"
        page = Page((root / "index.html").read_text())
        self.assertIn(("body", {"data-portal-home": "../../"}), page.elements)
        self.assertEqual({p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_file()},
                         {"index.html", "style.css", "game.js", "sound.mjs", "sound-worklet.mjs",
                          "wave.mjs", "assets/data.js", "assets/logo.png"})
        for tag, attrs in page.elements:
            resource = attrs.get("src") or (attrs.get("href") if tag == "link" else None)
            if resource:
                self.assertTrue((root / urlparse(resource).path).is_file(), resource)

    def test_shark_publishes_audio_dependencies_and_embedded_navigation(self):
        root = portal.ROOT / 'dist/hry/mission-shark'
        page = Page((root / 'index.html').read_text())
        self.assertIn(('body', {'data-portal-home': '../../'}), page.elements)
        self.assertEqual({p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file()},
                         {'index.html', 'style.css', 'game.js', 'sound.mjs', 'sound-worklet.mjs',
                          'wave.mjs', 'assets/data.js', 'assets/audio.js', 'assets/logo.png'})
        for tag, attrs in page.elements:
            resource = attrs.get('src') or (attrs.get('href') if tag == 'link' else None)
            if resource:
                self.assertTrue((root / urlparse(resource).path).is_file(), resource)
        resources = [a.get('src') or a.get('href') for tag, a in page.elements if tag in ('script','link','img')]
        for name in ('style.css','game.js','assets/data.js','assets/audio.js','assets/logo.png'):
            self.assertTrue(any(url and url.startswith(name+'?v=') for url in resources), name)
        for module in ('sound.mjs','wave.mjs'):
            self.assertIn("from './"+module+"'", (root/'sound-worklet.mjs').read_text())


if __name__ == "__main__":
    unittest.main()
