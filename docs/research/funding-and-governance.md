# Funding and governance

| Field        | Value                                                                                |
| ------------ | ------------------------------------------------------------------------------------ |
| Last updated | 2026-12-23                                                                           |
| Covers       | Ways to pay for the work, what was rejected, who decides, what is open               |
| Companions   | [BRD §10](../BRD.md#10-business-objectives), [market and users](market-and-users.md) |

Funders' pages were read on 2026-12-23. Calls open and close: check again before
applying.

## 1. In short

- The repository shows no legal body, no donation page and no sponsors.
- None of the five funds in earlier plans is a safe bet. One has ended, one cannot
  be confirmed, and three have conditions that Luminos does not meet today.
- NLnet no longer pays for work made with generative AI. Luminos is developed with
  such tools, so this must be decided before anyone writes an application.
- The realistic first steps are donations through a fiscal host, then support for
  organisations once there is a release they can deploy.

## 2. Constraints

1. No feature is ever behind a payment, and there is no proprietary edition
   (BRD G5 and §10).
2. No advertising, and nothing collected about users to sell or to show a sponsor
   (SEC-02).
3. The code stays under GPLv3, whoever pays for it.
4. People come to depend on Luminos every day. Do not promise more than the people
   and money at hand can maintain (R13).

## 3. Ways to raise money

| Option                         | Evidence                                                                                                                                                                                                                    | Needs first                                                      | View                                                                                 |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Donations                      | NV Access, which makes NVDA, is [funded mainly by grants and donations](https://www.nvaccess.org/about-nv-access/)                                                                                                          | Someone who may receive money (section 7)                        | Start here. Expect little before there are users                                     |
| Grants                         | See section 4                                                                                                                                                                                                               | A legal body for most of them; a finished first release for some | Good for one well-defined epic, not for upkeep                                       |
| Paid support for organisations | Employers and public programmes pay for most magnifiers used at work ([market report](market-and-users.md#43-who-pays))                                                                                                     | Signed packages (E9), and for most buyers Windows (E17 and E18)  | The best fit with the constraints. Too early now                                     |
| Sponsorship by companies       | Blender's fund shows [$326,644 a month, 45 companies and 8,000 people](https://fund.blender.org/)                                                                                                                           | Users, and rules on what a sponsor gets                          | Possible later. Blender is far larger and is used by its sponsors; it is no forecast |
| Training and certificates      | NV Access sells training and a [certificate for AUD 100](https://www.nvaccess.org/product/nvda-expert-certification/) (AUD 110 in the shop's list); the exam is free. A third of magnifier users at work want more training | Stable releases, teaching material                               | Later, and only on top of free guides                                                |
| Paying for one feature         | None found for magnifiers                                                                                                                                                                                                   | A public roadmap                                                 | Acceptable if the feature is in the BRD and ships to everyone                        |
| Consulting                     | None found                                                                                                                                                                                                                  | Spare time, which there is not                                   | Not planned                                                                          |

Organisations pay because they must accommodate an employee or a student.
Accessibility laws do not make them buy magnifiers
([market report](market-and-users.md#8-regulation)).

## 4. Grant programmes

| Programme                                                                                                                                                         | State on 2026-12-23                                                                                                                                                                                            | Conditions that matter                                                                                                                                                                                                                         | Fits Luminos?                                                                        |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| [Sovereign Tech Fund](https://www.sovereign.tech/programs/fund), run by the Sovereign Tech Agency (Germany)                                                       | Open, no deadline shown                                                                                                                                                                                        | At least €50,000. The software must already exist, with a history and a community, and other software must depend on it. "Speculative or recently launched projects are not eligible"                                                          | No. Luminos is an application, and nothing depends on it                             |
| [NLnet](https://nlnet.nl/restack/) (Netherlands), Restack fund                                                                                                    | Open. Next deadline 3 January 2027, then every two months                                                                                                                                                      | €5,000 to €50,000 for a first grant. A strong European dimension: normally 60% of the money goes to people in eligible countries. [No generative AI](https://nlnet.nl/foundation/policies/generativeAI/2.0/) for code, design or documentation | Only for work written by hand. The topic, internet infrastructure, is also a stretch |
| [NIDILRR](https://acl.gov/about-acl/about-national-institute-disability-independent-living-and-rehabilitation-research) (United States), Field Initiated Projects | [Research call](https://apply07.grants.gov/grantsws/rest/opportunity/att/download/355848) open until 8 February 2027. No development call found                                                                | Up to $250,000 a year for three years. Not for individuals or foreign bodies                                                                                                                                                                   | Only as partner of an American university or organisation                            |
| [Mozilla MOSS](https://www.mozilla.org/moss)                                                                                                                      | **Ended in practice**: "on indefinite hiatus" since 2020                                                                                                                                                       | None                                                                                                                                                                                                                                           | No                                                                                   |
| Microsoft AI for Accessibility                                                                                                                                    | **Not verified.** Its old address leads to Microsoft's [general accessibility page](https://www.microsoft.com/en-us/accessibility), which shows no call. Third-party lists give a deadline of 31 December 2026 | Projects that use AI                                                                                                                                                                                                                           | Unknown. Ask Microsoft before spending time on it                                    |

- **NLnet's rule is strict.** Version 2.0 of its policy (20 October 2026) allows
  generative AI only for reading and checking. An applicant must also disclose
  existing code that was generated to a significant degree. The older fund, NGI
  Zero Commons, took its last applications in June 2026.
- **The Sovereign Tech Fund did pay for desktop accessibility.** GNOME received
  [€1 million](https://www.sovereign.tech/tech/gnome) in 2023 and 2024 for work
  that included it. GNOME is infrastructure for others; Luminos is not. An EU
  version of the fund is being prepared.
- **NIDILRR is small and its future uncertain.** Its last round gave
  [$3,991,978 to 16 projects](https://acl.gov/news-and-events/announcements/acl-awards-4m-fund-16-field-initiated-research-and-development)
  for their first year (November 2026). The President's budget request for 2027
  proposes to [close its parent agency](https://www.ancor.org/article/fy27-budget-statement/).
  What Congress decided is not verified.

## 5. Rejected

| Idea                                      | Why not                                                                                                                    |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Paid features or an "open core"           | It would withhold help from disabled people to earn money                                                                  |
| Selling GPLv3 exceptions (dual licensing) | Every contributor would have to sign away rights, which puts contributors off, and few companies want to embed a magnifier |
| Charging for ready-made packages          | The people who need packages most are the least able to build from source, so this is a paywall                            |
| A hosted service                          | Magnification cannot wait for a network, and screen content must stay on the device (SEC-01)                               |
| Advertising                               | Clutter on a screen that is already hard to read                                                                           |
| Selling usage data                        | There is none, by design (SEC-02)                                                                                          |

## 6. Governance

**Now.** One maintainer decides. That is honest for the size of the project, and it
is its largest risk (R13).

**Next, when others contribute regularly.** Three to five maintainers with commit
rights, earned by steady work. Decisions that affect users are discussed in public
before they are made. A code of conduct applies from the first outside contributor;
the repository has none yet.

**Later, when there is money to manage.** A non-profit body with an elected board,
yearly public accounts, and the founder in a technical role. Ideas to keep:

- People with low vision sit on the board. At NV Access, [at least a third of the
  directors](https://www.nvaccess.org/about-nv-access/) must be blind or vision
  impaired.
- No organisation holds more than two seats of five or more.
- The body keeps a reserve of at least six months of costs.
- If it fails, GPLv3 lets anyone carry on.

## 7. Who can receive the money (OQ-5)

| Option                                                                     | For                                                                                                       | Against                                                                                           |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| The maintainer as a person                                                 | Nothing to set up                                                                                         | Personal tax and liability; many funders and buyers need an organisation                          |
| A fiscal host, such as [Open Source Collective](https://oscollective.org/) | Receives money, signs contracts and keeps public accounts for thousands of projects; open to applications | American, takes a fee (amount not verified), and may not satisfy European or American grant rules |
| [Software Freedom Conservancy](https://sfconservancy.org/projects/apply/)  | Applications accepted at any time; a closer legal home                                                    | Says itself that joining takes many months                                                        |
| An own non-profit                                                          | Full control; can employ people and apply for any grant                                                   | Costs time and money every year; pointless before there is income                                 |

**Working answer:** a fiscal host first, an own body only when income or an
employee requires it. Not decided.

## 8. Open decisions

1. The legal form, and in which country (OQ-5, needed by 1.0.0).
2. Whether to do any work without generative AI in order to qualify for NLnet.
3. What a sponsor gets. Suggested: a name on a page, and no say in priorities.
4. Whether the application may ever ask for a donation. Earlier plans had one prompt
   after 30 days of use. It would send nothing, but it interrupts people who find
   dialogs hard to read.
5. Who pays for signing certificates and test hardware before there is income; E9
   and the measurements in E5 need them.
6. Which paid support can honestly be offered with one maintainer.

Earlier plans also held revenue targets, sponsor tiers and support prices. They had
no source and are not repeated here.
