# Helio · Calculator Studio

**खोलें:** Windows File Explorer में `Helio Calculator Studio` खोलें और `index.html` पर डबल-क्लिक करें। इंस्टॉल, सर्वर या अकाउंट की ज़रूरत नहीं है। सभी ऐप फ़ाइलें एक ही फ़ोल्डर में रखें।

## Instruments
- **Calculate** — editable expression, live preview, operator precedence, parentheses, implied multiplication, right-associative powers, roots/logs, factorial, trig with DEG/RAD, inverse trig, named constants, **Ans**, memory, and a recallable 24-entry history. Enter or = commits a result. Keyboard navigation and eight appearance choices are available. History, memory and theme stay in browser-local storage when the browser allows it; settings can differ between browsers and local-file policies.
- **Graph** — plot a function of `x` over a custom interval, with an automatically scaled vertical axis and keyboard-operable numerical trace. Use radians here, independently of calculator mode. The graph samples real values; very narrow features and some discontinuities may not be represented. It is a visual aid, not a symbolic solver.
- **Convert** — length, mass, time, temperature, area, volume, speed, digital data, energy and angle. US liquid measures are labeled, SI and binary data prefixes are distinct, and temperatures below absolute zero are rejected.
- **Bases** — exact signed-integer conversion in binary, octal, decimal and hexadecimal with BigInt; no silent 32-bit truncation.

**Examples:** `2(3 + 4)^2 = 98`; `hypot(3,4) = 5`; `sin(30) = 0.5` in DEG; `80 * 15% = 12`. The percent operator always divides its operand by 100. Non-integer scientific calculations use ordinary double-precision floating point; the display rounds to 13 significant digits. This is not a complex-number, arbitrary-precision decimal or computer-algebra system.

## Appearance
Use **Theme** in the top-right corner. Choose **System** to follow your operating system, or choose **Daylight**, **Dark**, **Ocean**, **Forest**, **Plum**, **Warm Paper** (the original light theme), or **High Contrast**. Theme changes take effect immediately, including on the graph, and are saved with your other preferences in that browser. To use the picker without a mouse, focus **Theme**, press Enter, then use Tab and arrow keys. Esc closes the picker.

## Project layout
- `index.html`, `style.css`, `helio.svg`: local, responsive interface and original visual identity.
- `math.js`: tokenizer and expression parser with an explicit function allowlist; conversion tables and integer formatting. Never executes user strings as code.
- `studio.js`: readout, editing controls, history, graph sampling, trace and conversions.
- `tests/math.test.cjs`: 88 calculation, error-case and conversion tests.
- `tests/browser.test.cjs`, `tests/smoke-checks.js`: repeatable off-screen browser checks at desktop and 390px mobile viewport with a fresh-document theme persistence check, a forced dark-device run, and a direct file-entry check. No foreground window or localhost service is needed.
- `tests/artifacts/`: generated screenshots from the isolated browser run, including alternate themes.

## Run verification
From this directory with Node.js installed:
```powershell
node --test tests/math.test.cjs
node tests/browser.test.cjs
```
The browser test uses a fresh temporary profile with a local Chrome or Edge executable. Set `HELIO_BROWSER` to an alternative Chromium executable if necessary. No npm dependencies or build step required.

## Research behind the design
- [Microsoft: Use the Calculator in Windows](https://support.microsoft.com/en-au/windows/apps/use-the-calculator-in-windows) — distinct modes, useful conversions, memory and history.
- [Desmos Scientific Calculator User Guide](https://help.desmos.com/hc/en-us/articles/47067799244941-Desmos-Scientific-Calculator-User-Guide) — visible angle modes and keyboard-driven expression entry.
- [W3C: Developing a Keyboard Interface](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/) — native controls and clear focus indicators.

No external fonts, runtime requests, analytics or libraries. The design and implementation are original.
