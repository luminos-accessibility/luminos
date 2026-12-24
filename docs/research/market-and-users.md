# Market and users

| Field        | Value                                                                     |
| ------------ | ------------------------------------------------------------------------- |
| Last updated | 2026-12-23                                                                |
| Covers       | Who has low vision, how they work, what they use and pay, what is missing |
| Companions   | [BRD](../BRD.md), [funding and governance](funding-and-governance.md)     |

Web pages were read on 2026-12-23 unless another date is given. Prices are without
tax. "Not verified" means that we found no source good enough to rely on.

## 1. In short

- Nobody knows how many people need a screen magnifier. The usual figures include
  people who need glasses or cataract surgery, not software.
- In WebAIM's 2018 survey the operating system's magnifier is the most common choice;
  among people at work it is ZoomText. Most people use more than one kind of assistive
  technology. At work, about half
  of those who use magnification software also use its speech.
- The free tools have moved. NVDA, the free Windows screen reader, has had a
  magnifier since August 2026. Windows Magnifier reads aloud. KDE Plasma sharpens
  zoomed text.
- We found no tool that joins magnification and speech on Linux, and none that is
  the same on every desktop system. The only released tools we found that draw text
  again at the magnified size are two commercial ones for Windows.

## 2. Who the users are

| Group                                           | People                                   | Year                     | Source                                                                                  |
| ----------------------------------------------- | ---------------------------------------- | ------------------------ | --------------------------------------------------------------------------------------- |
| Any near or distance vision impairment          | At least 2.2 billion                     | Fact sheet of 2026-02-10 | [WHO](https://www.who.int/news-room/fact-sheets/detail/blindness-and-visual-impairment) |
| Blind                                           | 43.3 million                             | 2020                     | GBD                                                                                     |
| Moderate or severe vision impairment            | 295 million                              | 2020                     | GBD                                                                                     |
| Uncorrected presbyopia (near vision)            | 510 million                              | 2020                     | GBD                                                                                     |
| Moderate or severe, forecast                    | 474 million                              | 2050                     | GBD                                                                                     |
| United States: loss that glasses cannot correct | 7.08 million, of whom 1.08 million blind | 2017                     | [Flaxman 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8120442/)                       |

GBD is the [Global Burden of Disease study](https://pmc.ncbi.nlm.nih.gov/articles/PMC7820390/) (2021). We found no newer
worldwide estimate.

**Who counts as addressable.** The 2.2 billion are not a market: they include
everyone who needs reading glasses. The 295 million are an upper bound, because
they count how people see with the glasses they have. Among people aged 50 and
over, uncorrected refractive error accounts for 86.1 million of these cases and
cataract for 78.8 million ([causes study](https://pmc.ncbi.nlm.nih.gov/articles/PMC7820391/)). Both can be treated.

Luminos is for people whose loss glasses do not correct, who have some useful
sight, and who use a computer. The American estimate comes closest: about 6
million people who are not blind. We found no figure for how many of them use a
desktop computer, and none for Linux or OpenBSD.

**A claim to avoid.** An [article by Axess Lab](https://axesslab.com/make-site-accessible-screen-magnifiers/) (2017) says that about ten
times as many people use magnifiers as screen readers. It gives no source. A
[GOV.UK survey](https://accessibility.blog.gov.uk/2016/11/01/results-of-the-2016-gov-uk-assistive-technology-survey/) of 712 people who use assistive technology (2016) found
almost equal shares: 30% used a screen magnifier and 29% a screen reader. Do not
repeat the ten-to-one ratio.

## 3. How they work

WebAIM does not control who answers its surveys, and says that they may not
represent everyone.

### 3.1 WebAIM Low Vision Survey 2 (September 2018, 248 responses)

Still WebAIM's latest [survey of people with low vision](https://webaim.org/projects/lowvisionsurvey2/). One
response in 248 came from Linux.

| Finding                                                              | Share |
| -------------------------------------------------------------------- | ----- |
| Use two or more kinds of assistive technology                        | 68%   |
| Use the operating system's magnification as their main magnifier     | 45.1% |
| Use a separate magnifier: ZoomText 19.3%, SuperNova 3.9%, MAGic 1.3% | 24.5% |
| Often use a screen reader                                            | 45.2% |
| Magnify to 400% or more                                              | 17.9% |
| Are sensitive to light and glare                                     | 61.3% |
| Have a limited field of vision                                       | 48.8% |
| Use a high-contrast mode (most of them light text on dark)           | 51.4% |
| Always or often use the keyboard to move through web pages           | 60.4% |
| Give up reading at least a few times a week because it is too hard   | 42.4% |

**Do not mix it up with [Low Vision Survey 1](https://webaim.org/projects/lowvisionsurvey/)** (March 2013, 216
responses), in which 23% used both a screen reader and a screen magnifier. The
2018 survey also contains a 23%, but for people who use four or more technologies.

### 3.2 Assistive technology at work (2021 to 2024)

An American research centre followed employed people in the United States and
Canada from 2021 to 2024 ([workplace study, 2026][nrtc]).

- Of 54 workers with low vision in 2024, 48.2% used separate magnification
  software and 46.3% the built-in kind.
- In 2022, 60.6% of those who used magnification software used ZoomText, 21.1%
  Windows Magnifier and 9.9% Zoom on the Mac.
- What 70 of them used in it: magnification 94.2%, pointer enhancements 82.9%,
  text cursor enhancements 55.7%, colour changes 54.3%, **speech 48.6%** and focus
  enhancements 31.4%.
- 33.8% said that more training would help them.

A [reading study with 20 people with low vision](https://pmc.ncbi.nlm.nih.gov/articles/PMC10923554/) (2023) found no significant
difference between a lens and full-screen magnification, in performance or in
preference. There is no single best mode.

### 3.3 Screen readers beside the magnifier

This is what Luminos has to coexist with. Survey 11 is the newest.

| Screen reader     | Primary, [survey 10](https://webaim.org/projects/screenreadersurvey10/) (Dec 2023 to Jan 2024, 1,539 responses) | Primary, [survey 11](https://webaim.org/projects/screenreadersurvey11/) (Jul to Aug 2026, 1,780 responses) | Commonly used, survey 10 | Commonly used, survey 11 |
| ----------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------ | ------------------------ |
| JAWS              | 40.5%                                                                                                           | 55.0%                                                                                                      | 60.5%                    | 69.2%                    |
| NVDA              | 37.7%                                                                                                           | 32.9%                                                                                                      | 65.6%                    | 59.3%                    |
| VoiceOver         | 9.7%                                                                                                            | 6.5%                                                                                                       | 43.9%                    | 42.0%                    |
| ZoomText / Fusion | 2.7%                                                                                                            | 2.1%                                                                                                       | 7.5%                     | 7.3%                     |
| Orca              | 2.4%                                                                                                            | 1.4%                                                                                                       | 8.3%                     | 6.5%                     |
| Narrator          | 0.7%                                                                                                            | 0.4%                                                                                                       | 37.3%                    | 36.1%                    |

- In 2026, 18.0% of respondents reported low vision. 90.7% used their primary
  screen reader on Windows and 1.6% on Linux.
- More answers came from North America in 2026, where JAWS is strongest. WebAIM
  says that this alone does not explain the change.
- NV Access counts [more than 250,000 NVDA users in 175 countries](https://www.nvaccess.org/wbu/) (2025).
  Free, open-source assistive technology can reach many people.

## 4. What they buy and what it costs

### 4.1 ZoomText, JAWS and Fusion

All three run on Windows only. Fusion is ZoomText and JAWS together. Prices are
from the [Vispero store](https://store.vispero.com/) in US dollars.

| Product                   | Perpetual | Subscription, one year | Home Annual |
| ------------------------- | --------- | ---------------------- | ----------- |
| ZoomText Magnifier        | $905      | $392                   | None        |
| ZoomText Magnifier/Reader | $1,259    | $545                   | $93.50      |
| JAWS Home                 | $1,572    | $674                   | $104.50     |
| JAWS Professional         | $2,316.50 | $1,003                 | None        |
| Fusion Home               | $2,309    | $995                   | $187        |
| Fusion Professional       | $3,262    | $1,412                 | None        |

- **Home Annual changes the price argument.** A home user in the United States
  gets ZoomText with speech for $93.50 a year, for non-commercial use, and college
  students and staff may [get it free](https://portal.freedomscientific.com/HomeUse/HigherEd). The store lists the same prices for Canada.
  We found no such offer for other countries.
- In the United Kingdom, [RNIB](https://shop.rnib.org.uk/collections/magnification-software) sells a one-year ZoomText Magnifier/Reader
  subscription for £410.

### 4.2 SuperNova

Windows only, sold in the United States through dealers. [MaxiAids](https://www.maxiaids.com/supernova-screen-magnifier-with-speech) asks
$545 for the magnifier, $825 with speech and $1,665 with a full screen reader.
Dolphin's own price pages still list the USB edition, [withdrawn in January
2025](https://yourdolphin.com/SuperNova-USB), so they are out of date and not used here.

### 4.3 Who pays

At work in the United States and Canada, separate magnification software was paid
for by the employer (50.0%), a government programme such as vocational
rehabilitation (36.5%) or the user (13.5%), says the [workplace study][nrtc].

## 5. Competing products

### 5.1 Magnifiers

| Tool                                                                                                                                              | System     | Highest zoom   | Views                                                                                                                                                                | Text at high zoom                                                                                                                                                    | Speech in the same tool                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Windows Magnifier](https://support.microsoft.com/en-us/accessibility/windows/magnifier/use-magnifier-to-make-things-on-the-screen-easier-to-see) | Windows    | 16x (a)        | Full screen, lens, docked; [a zoom level per monitor](https://blogs.windows.com/windowsexperience/2026/12/03/2026-a-year-in-recap-windows-accessibility/) since 2026 | [Edges smoothed](https://support.microsoft.com/en-us/accessibility/windows/magnifier/chapter-5-making-content-clearer)                                               | [Yes](https://support.microsoft.com/en-us/accessibility/windows/magnifier/chapter-6-reading-text-aloud): reads aloud on request, with natural voices                                           |
| [Zoom](https://support.apple.com/guide/mac-help/zoom-in-on-your-mac-screen-mchl779716b8/mac)                                                      | macOS      | 40x (b)        | Full screen, split, picture in picture; a zoom level per display                                                                                                     | Image smoothed                                                                                                                                                       | Partly: a separate setting [speaks the item under the pointer](https://support.apple.com/guide/mac-help/change-read-speak-settings-for-accessibility-spch638/mac), always or only while zoomed |
| [NVDA](https://download.nvaccess.org/documentation/userGuide.html) 2026.2 and later                                                               | Windows    | 50x            | Full screen; docked is planned                                                                                                                                       | Not redrawn                                                                                                                                                          | Yes: a full screen reader                                                                                                                                                                      |
| [ZoomText](https://vispero.com/zoomtext-screen-magnifier-software/)                                                                               | Windows    | 36x or 60x (c) | Full, overlay, lens, line, four docked                                                                                                                               | Redrawn (xFont)                                                                                                                                                      | Yes, in Magnifier/Reader                                                                                                                                                                       |
| [SuperNova](https://yourdolphin.com/product/features?id=1&pid=1)                                                                                  | Windows    | 64x            | Eight, full screen to movable window                                                                                                                                 | Redrawn (True Fonts) in [Microsoft 365 and Office 2021](https://yourdolphin.com/product/version?id=533), not everywhere in Windows ([details](font-re-rendering.md)) | Yes, in two of three editions                                                                                                                                                                  |
| [KDE Plasma zoom](https://docs.kde.org/stable_kf6/en/plasma-desktop/kcontrol/kcmaccess/)                                                          | Linux      | 100x           | Full screen, or a region at the pointer                                                                                                                              | Sharpened from the image since 6.7                                                                                                                                   | No                                                                                                                                                                                             |
| [GNOME zoom](https://help.gnome.org/gnome-help/a11y-mag.html)                                                                                     | Linux      | Not stated     | Full screen or part of it                                                                                                                                            | Not redrawn                                                                                                                                                          | No                                                                                                                                                                                             |
| KMag, Magnus, xzoom                                                                                                                               | Linux, X11 | Varies         | A window                                                                                                                                                             | Not redrawn                                                                                                                                                          | No                                                                                                                                                                                             |

(a) Not verified: no Microsoft page states it. (b) From [iMore](https://www.imore.com/how-use-zoom-mac); not verified on an Apple page.
(c) Vispero contradicts itself. Its product page says up to 36x. Its
[user guide of May 2026](https://support.freedomscientific.com/content/documents/manuals/ZoomText/ZoomText_User_Guide_English_US.pdf), for Windows 10 and 11, says 1x to 60x.

**NVDA is the most important change.** Its magnifier arrived in [version
2026.2](https://www.nvaccess.org/post/nvda-2026-2/) on 31 August 2026. It follows the focus or the pointer and offers
greyscale and inverted colours; [docked modes](https://www.nvaccess.org/post/in-process-8th-september-2026/) are a high priority. NVDA
now joins magnification with full speech, free and open source, but only on
Windows.

### 5.2 Linux and Wayland

GNOME [deleted its X11 session](https://www.heise.de/en/news/X11-in-Gnome-is-history-backend-removed-11067046.html) before [version 50](https://release.gnome.org/50/) (18 March 2026).
KDE [removed its own in Plasma 6.8](https://kde.org/announcements/plasma/6/6.8.0/) (14 October 2026).

| Tool                                                       | Status on Wayland                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| KDE Plasma zoom                                            | Works. Follows the text cursor [since 6.6](https://discuss.kde.org/t/proposal-accesibility-zoom-should-follow-ui-focus-keyboard-navigation/44482), if turned on. The [source code](https://invent.kde.org/plasma/kwin/-/tree/master/src/plugins/zoom) has no tracking of other keyboard focus, although the manual describes it. [Sharpening](https://bugs.kde.org/show_bug.cgi?id=509770) came with 6.7. A user reported [lag after 6.7](https://mail.kde.org/pipermail/plasma-devel/2026-July/124031.html). |
| GNOME zoom                                                 | Works. Four small [changes](https://github.com/GNOME/gnome-shell/commits/main/js/ui/magnifier.js) landed between July and October 2026. A user reported in March that it [became worse with Wayland](https://discourse.gnome.org/t/will-gnome-ever-improve-the-desktop-zoom/34459) and that taking a picture of one window fails while zoomed.                                                                                                                                                                |
| KMag                                                       | Shows an empty window. The [bug][kmagbug] has been open since 2021. A patch was attached on 9 December 2026 and is not merged. KMag is still released, most recently as 26.12.0.                                                                                                                                                                                                                                                                                                                              |
| [Magnus](https://github.com/stuartlangridge/magnus), xzoom | Magnus: no sign of support, last changed in October 2024. xzoom: an X11 program, current state not verified.                                                                                                                                                                                                                                                                                                                                                                                                  |
| [wooz](https://github.com/negrel/wooz) and similar         | Small new magnifiers for compositors that offer the wlroots capture protocol. No speech.                                                                                                                                                                                                                                                                                                                                                                                                                      |

Orca reads the screen on Linux and does not magnify. People who need both combine
it with the desktop's zoom: two tools, two sets of shortcuts.

### 5.3 OpenBSD, and tools for several systems

OpenBSD has more than nothing. Its ports tree contains [Orca 51.2](https://github.com/openbsd/ports/tree/master/x11/gnome/orca), the
[accessibility bus](https://github.com/openbsd/ports/tree/master/x11/gnome/at-spi2-core) and KDE Plasma's window manager. Whether they
work together there is not verified.

No tool in the first table covers more than one of Linux, macOS and Windows. The
Virtual Magnifying Glass, a lens without speech, did, but its [source is
frozen](https://github.com/minos-org/magnifier).

## 6. Gaps

| Gap                                                      | Who feels it                 | State of the evidence                                                                                                                                                                                                                                                                   |
| -------------------------------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Magnification and speech in one tool on Linux            | Linux users with low vision  | Searched; none found                                                                                                                                                                                                                                                                    |
| The same tool on several systems                         | People who use more than one | See section 5.3                                                                                                                                                                                                                                                                         |
| Text drawn again at the magnified size, in open source   | People above about 4x        | Among released tools, only ZoomText and SuperNova do it. A [Windows project](https://github.com/AGLAccess-Works/magnifier) with public source does too, but has no release and no open-source licence. Plasma sharpens the image instead. See [font re-rendering](font-re-rendering.md) |
| An affordable suite outside the United States and Canada | Home users elsewhere         | Home Annual was found for those two countries only                                                                                                                                                                                                                                      |

## 7. Complaints

Single reports: they show what goes wrong, not how often.

- **Instability.** A worker in the [workplace study][nrtc] has to switch ZoomText off
  in online meetings "to prevent either ZoomText or the meeting from crashing".
  Another user reported [delays of up to ten seconds](https://www.applevis.com/forum/assistive-technology/windows-fusionzoomtext-delays-when-switching-between-apps) (July 2024).
- **No one to fix it.** A GNOME contributor answered the thread in section 5.2:
  "there aren't enough people to work on everything".
- **No replacement.** KMag users say in the [bug][kmagbug] that Plasma's magnified
  region, which follows the pointer, cannot replace a window that stays in place.

## 8. Regulation

| Rule                                                                                                                                                                                         | Who it binds                                                                                                                | Standard                                                                                                                                                                      | State                                                                                                                                                                                                                                                                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [European Accessibility Act](https://eur-lex.europa.eu/eli/dir/2019/882/oj/eng)                                                                                                              | Makers and sellers of listed products and services, such as computers, operating systems, banking, e-books and online shops | Its own requirements; [EN 301 549 V4.1.1](https://www.dwt.com/insights/2026/09/european-accessibility-act-ict-standards-update), published on 2 September 2026, uses WCAG 2.2 | Applies since 28 June 2025                                                                                                                                                                                                                                                                                                             |
| [Section 508](https://www.access-board.gov/ict/)                                                                                                                                             | US federal agencies                                                                                                         | WCAG **2.0** Level A and AA                                                                                                                                                   | In force                                                                                                                                                                                                                                                                                                                               |
| [ADA Title II web rule](https://www.federalregister.gov/documents/2026/04/20/2026-07663/extension-of-compliance-dates-for-nondiscrimination-on-the-basis-of-disability-accessibility-of-web) | US state and local government                                                                                               | WCAG 2.1 Level AA                                                                                                                                                             | Dates moved on 20 April 2026: to 26 April 2027 for populations of 50,000 or more, and to 26 April 2028 for smaller ones and special districts. A US government office [asked for its withdrawal](https://advocacy.sba.gov/2026/06/23/advocacy-recommends-that-doj-withdraw-ada-accessibility-rule-for-small-governments/) in June 2026 |
| [HHS Section 504 rule](https://www.deque.com/blog/hhs-section-504-deadline-extended-what-did-and-didnt-change-and-what-your-organization-needs-to-do/)                                       | Recipients of US health funding                                                                                             | WCAG 2.1 Level AA                                                                                                                                                             | Moved to 11 May 2027 with 15 or more employees, and to 10 May 2028 for smaller ones                                                                                                                                                                                                                                                    |

**These rules do not create demand for magnifiers.** They make websites, documents
and products accessible; they do not make anyone buy assistive technology. Demand
comes from accommodating an employee or a student (section 4.3). The rules matter
to Luminos as a product: a public buyer will ask whether it conforms.

## 9. How tools reach users

- **Employers and rehabilitation agencies.** Most people in the [workplace
  study][nrtc] had help from a state agency. Almost 40% said it did not fully meet
  their needs, mostly for lack of training. In the United Kingdom, [Access to
  Work](https://www.gov.uk/access-to-work) can pay for assistive software.
- **Schools.** American schools must provide assistive technology that a child's
  special education [requires](https://www.law.cornell.edu/cfr/text/34/300.105).
- **Dealers and specialists**, who choose, install and teach. SuperNova is sold in
  the United States only this way.
- **The operating system** and, on Linux, the distribution. We have no figures.

## 10. Market size estimates

| Publisher                                                                                                                      | What it measures                           | Base                | Forecast             |
| ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------ | ------------------- | -------------------- |
| [Emergen Research](https://www.emergenresearch.com/industry-report/visually-impaired-assistive-technologies-market)            | Assistive technology for visual impairment | $2.57 billion, 2026 | $5.09 billion, 2035  |
| [Mordor Intelligence](https://www.mordorintelligence.com/industry-reports/assistive-technologies-for-visually-impaired-market) | The same                                   | $7.09 billion, 2026 | $12.42 billion, 2031 |
| [Research Nester](https://www.researchnester.com/reports/assistive-technologies-for-visually-impaired-market/8531)             | The same                                   | $8.4 billion, 2026  | $25.2 billion, 2035  |
| [GM Insights](https://www.gminsights.com/industry-analysis/screen-readers-software-market)                                     | Screen reader software                     | $1.21 billion, 2023 | $2.9 billion, 2032   |

For the same year and nominally the same market, the highest is more than three
times the lowest. The methods are not public, and none isolates screen
magnification. Do not base a plan on them.

## 11. What follows for Luminos

1. **Price is not the main argument.** Built-in magnifiers and NVDA are free, and
   an American home user pays $93.50 a year for ZoomText. What only Luminos would
   offer is one tool, with speech, that is the same on every system.
2. **The evidence supports Linux first, and makes Wayland urgent.** Linux has no
   combined tool. But current GNOME and Plasma have no X11 session, so until E8
   Luminos can only serve people on older releases and other desktops. That is why E8 now
   comes before E5 to E7.
3. **Speech belongs in the magnifier.** At work, about half of magnifier users use
   it there. This supports E10 and E11.
4. **Pointer aids and colours come before sharper text.** At work, 82.9% of the users of
   magnification software use pointer enhancements and 54.3% colour changes; in WebAIM's
   survey 51.4% use high contrast and 17.9% magnify to 400% or more. This supports E6
   before E13. We found no figure for caret tracking (E7).
5. **Offer every mode and favour none.** This supports E5.
6. **Expect a screen reader next to Luminos,** on Windows even one with its own
   magnifier. Test what happens when both are on (A11Y-03).
7. **Design for the people who install and teach.** Employers and agencies pay,
   and training is what users lack. That means clear guides, signed packages, and
   a conformance statement against WCAG 2.2, EN 301 549 and Section 508.
8. **Windows has most of the users and now two free tools that magnify and speak.**
   Look at NVDA's magnifier again before E17 is planned.

## 12. What we do not know

- How many people with low vision use Linux or OpenBSD, and on which desktops.
- How GNOME and Plasma zoom behave in daily use: section 5.2 rests on documents,
  code and single reports, not on our own tests.
- How people with low vision use computers at home now. The survey is from 2018.

[nrtc]: https://www.blind.msstate.edu/sites/www.blind.msstate.edu/files/2026-08/NRTC%20AT%20Study%20Final%20Report%202026.pdf
[kmagbug]: https://bugs.kde.org/show_bug.cgi?id=438912
