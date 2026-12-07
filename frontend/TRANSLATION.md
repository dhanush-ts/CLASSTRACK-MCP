# Language switcher (Google Translate)

The header's language dropdown translates the whole app with Google Translate, using
our own styled dropdown instead of Google's widget.

## Why it was rebuilt

Google's website widget renders its own `<select>`, a "Powered by Google" label, and a
blue banner bar that pushes the page down 40px. None of it can be styled properly.
The old component also injected the Google script again on every mount (React
StrictMode runs effects twice in development).

## How it works

```
components/Translate.jsx        our dropdown (Radix DropdownMenu, keyboard accessible)
        │ setLanguage('ta')
        ▼
lib/googleTranslate.js          loads Google's script ONCE into a hidden container,
        │                       then sets <select class="goog-te-combo"> to 'ta'
        ▼                       and fires a 'change' event
Google Translate                translates the page, stores the choice in the
                                `googtrans` cookie ("/en/ta") and re-applies it on reload
```

* **Current language** is read from the `googtrans` cookie, so the dropdown shows the
  right language after a refresh.
* **Back to English** clears that cookie and reloads. Google has no reliable "show
  original" call for the hidden widget.
* **Google's UI is hidden** by `GoogleTranslate.scss` (bottom section): the widget, the
  top banner, the hover tooltip and the highlight. It also stops Google from moving the
  page down (`body { top: 0 }`).
* **Language names aren't translated:** the dropdown has `translate="no"` and the
  `notranslate` class, so "தமிழ்" stays "தமிழ்".
* **React crash guard:** Google wraps text in `<font>` tags behind React's back, which
  can crash React with `Failed to execute 'removeChild' on 'Node'` when the page changes.
  `patchDomForTranslation()` applies the standard guard (facebook/react#11538).

## Customising

* **Colours, sizes, dark mode:** the variables at the top of `src/components/GoogleTranslate.scss`.
* **Languages offered:** the `LANGUAGES` array in `src/components/Translate.jsx`
  (`code` = Google language code, `native` = name shown, `label` = English name).
* **Small screens** (< 640px) show only the globe icon.
