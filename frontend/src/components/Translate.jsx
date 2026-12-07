import { useEffect, useState } from 'react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { Check, ChevronDown, Globe, Loader2 } from 'lucide-react'
import { getCurrentLanguage, loadTranslateEngine, setLanguage } from '@/lib/googleTranslate'
import './GoogleTranslate.scss'

// Edit this list to change the languages offered. `native` is shown big,
// `label` (English name) underneath. Codes are Google Translate codes.
const LANGUAGES = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు' },
  { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ' },
  { code: 'ml', label: 'Malayalam', native: 'മലയാളം' },
  { code: 'mr', label: 'Marathi', native: 'मराठी' },
  { code: 'bn', label: 'Bengali', native: 'বাংলা' },
  { code: 'gu', label: 'Gujarati', native: 'ગુજરાતી' },
  { code: 'pa', label: 'Punjabi', native: 'ਪੰਜਾਬੀ' },
  { code: 'ur', label: 'Urdu', native: 'اردو' },
  { code: 'fr', label: 'French', native: 'Français' },
  { code: 'es', label: 'Spanish', native: 'Español' },
  { code: 'de', label: 'German', native: 'Deutsch' },
  { code: 'ar', label: 'Arabic', native: 'العربية' },
  { code: 'zh-CN', label: 'Chinese', native: '中文' },
]

export const GoogleTranslate = () => {
  const [current, setCurrent] = useState(getCurrentLanguage)
  const [status, setStatus] = useState('loading') // loading | ready | error

  useEffect(() => {
    let alive = true
    loadTranslateEngine(LANGUAGES.map((l) => l.code))
      .then(() => alive && setStatus('ready'))
      .catch(() => alive && setStatus('error'))
    return () => {
      alive = false
    }
  }, [])

  const choose = async (code) => {
    if (code === current) return
    setCurrent(code)
    try {
      await setLanguage(code)
    } catch {
      setStatus('error')
    }
  }

  const active = LANGUAGES.find((l) => l.code === current) ?? LANGUAGES[0]

  return (
    <DropdownMenu.Root>
      {/* translate="no" + notranslate: Google must not translate the language names */}
      <DropdownMenu.Trigger
        className="lang-switcher__trigger notranslate"
        translate="no"
        aria-label={`Change language (current: ${active.label})`}
      >
        {status === 'loading' ? (
          <Loader2 className="lang-switcher__icon lang-switcher__icon--spin" aria-hidden />
        ) : (
          <Globe className="lang-switcher__icon" aria-hidden />
        )}
        <span className="lang-switcher__label">{active.native}</span>
        <ChevronDown className="lang-switcher__chevron" aria-hidden />
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="lang-switcher__menu notranslate"
          translate="no"
          align="end"
          sideOffset={8}
          collisionPadding={12}
        >
          <DropdownMenu.Label className="lang-switcher__heading">Translate page</DropdownMenu.Label>
          <DropdownMenu.RadioGroup value={current} onValueChange={choose} className="lang-switcher__list">
            {LANGUAGES.map((lang) => (
              <DropdownMenu.RadioItem
                key={lang.code}
                value={lang.code}
                className="lang-switcher__item"
                disabled={status !== 'ready' && lang.code !== 'en'}
              >
                <span className="lang-switcher__text">
                  <span className="lang-switcher__native">{lang.native}</span>
                  {lang.native !== lang.label && <span className="lang-switcher__english">{lang.label}</span>}
                </span>
                <DropdownMenu.ItemIndicator className="lang-switcher__check">
                  <Check aria-hidden />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
          {status === 'loading' && <p className="lang-switcher__note">Loading translator…</p>}
          {status === 'error' && <p className="lang-switcher__note lang-switcher__note--error">Translation is unavailable right now.</p>}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
