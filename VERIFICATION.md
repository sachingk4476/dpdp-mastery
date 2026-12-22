# VERIFICATION — sources, facts checked and differences found

Law checked on: **22 December 2026**.

## 1. Sources used (all official)

| # | Document | File | Status |
|---|---|---|---|
| 1 | Digital Personal Data Protection Act, 2023 (Act 22 of 2023), Gazette 11 August 2023 | `sources/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf` | Obtained. 44 sections, 9 chapters, the Schedule. Extracted complete. |
| 2 | DPDP Rules, 2025, G.S.R. 846(E), 13 November 2025 | `sources/DPDP_Rules_2025_English_only.pdf` | Obtained. 23 rules, 7 schedules. Extracted complete. |
| 3 | Corrigendum, G.S.R. 892(E), dated 10 December 2025 (Gazette No. 806, 11 December 2025) | `sources/3c7ebbae0e5456f493f486e6845df86b.pdf` | Obtained. Applied (see section 4). |
| 4 | DPDP (Removal of Difficulties) Order, 2026, S.O. 5458(E), dated 5 October 2026 | `sources/SO_5458E_Removal_of_Difficulties_Order_2026.pdf`, downloaded from meity.gov.in | Obtained. Gazette Part II, Section 3(ii), **6 October 2026**. Applied. |
| 5 | Commencement notification, G.S.R. 843(E), 13 November 2025 (Gazette No. 757) | `sources/c56ceae6c383460ca69577428d36828b.pdf` | Obtained. |
| 6 | PIB release, "Consent Manager Registration Framework Comes into Effect", posted 14 November 2026 | pib.gov.in, PRID 2336151 | Read. Confirms Phase 2 and Phase 3 dates. |
| 7 | MeitY circular F. No. 2(1)/2026-Pers.I, 6 May 2026, inviting applications for Chairperson (1 post) and Members (4 posts) of the Board | meity.gov.in | Read. |

Extraction: `tools/extract_law.py` (text and structure) and `tools/apply_amendments.py` (official corrections). Output: `sources/text/` and `content/law/`. The completeness check compared every six-word run of the PDF text with the extracted Act; every mismatch was a page header, a marginal heading or a marginal Act citation. All 44 sections, all 23 rules, the Act Schedule and all seven Rules schedules are present. The gazette PDFs carry Hindi mastheads; only English text is used.

## 2. Facts from the brief, checked against the official text

| Lead in the brief (secondary research, 22 Dec 2026) | Official position | Result |
|---|---|---|
| Phase 1, Nov 2025: Rules 1, 2 and 17 to 21 | Rule 1(2): "Rules 1, 2 and 17 to 21 shall come into force on the date of their publication in the Official Gazette." G.S.R. 846(E) is dated 13 November 2025. | **Confirmed.** Also in force from Phase 1 under G.S.R. 843(E)(a): Act s. 1(2), s. 2, ss. 18 to 26, ss. 35, 38 to 43, s. 44(1) and (3). The brief did not list these. |
| Phase 2, Nov 2026: Rule 4, s. 6(9), s. 27(1)(d) | Rule 1(3): Rule 4 "one year after the date of publication". G.S.R. 843(E)(b): s. 6(9) and s. 27(1)(d) "one year from the date of publication". PIB (14 Nov 2026): framework "came into effect on 13 November 2026". | **Confirmed. Date: 13 November 2026.** |
| Phase 3, May 2027: Rules 3, 5 to 16, 22, 23 and "most duties under the Act" | Rule 1(4): Rules 3, 5 to 16, 22 and 23, eighteen months after publication. G.S.R. 843(E)(c): ss. 3 to 5, s. 6(1) to (8) and (10), ss. 7 to 17, s. 27 except (1)(d), ss. 28 to 34, 36, 37 and s. 44(2). PIB: "scheduled to come into effect on 13 May 2027". | **Confirmed, with a correction.** Phase 3 brings in *all* substantive duties, rights, exemptions, the Board's inquiry powers and penalties, not "most". Even s. 3 (application) starts only in Phase 3. **Date: 13 May 2027.** |
| 13th or 14th? | See note in section 3. | **Concluded: the 13th** (13 Nov 2025, 13 Nov 2026, 13 May 2027). |
| MeitY discussed shortening the 18-month window (Jan 2026); no notified change | No amending notification to G.S.R. 843(E) or Rule 1 found on meity.gov.in or egazette.gov.in. PIB (14 Nov 2026) still gives 13 May 2027. A press report (18 Dec 2026) says the IT Secretary ruled out any extension beyond May 2027; that is a press report, not a notification. | **No change notified.** |
| No notification naming Significant Data Fiduciaries | None found on official sites. | **Unchanged: no SDF notified.** |
| No notice appointing the Board's Chairperson or Members | Official: MeitY circular of 6 May 2026 invited applications (1 Chairperson, 4 Members). No appointment notice found. A press report of 16 Nov 2026 says the Board still had no Chairperson or Members. | **Unchanged: no appointment notice found.** The s. 18(1) notification establishing the Board was not located; the MeitY circular states the Board "has been established". Labelled "Official text not checked" where relevant. |
| Oct 2026 Order: clarifies s. 9(1) on parental/guardian consent; "audit" to "data audit" in s. 10(2)(c)(ii) | Order para 2(i): in s. 9(1), "child or a person with disability," becomes "child or of a person with disability"; para 2(ii): in s. 10(2)(c)(ii), "audit" becomes "data audit". In force on publication, 6 October 2026. | **Confirmed.** Dated 5 October 2026; published 6 October 2026. The change is textual. It makes clear that verifiable consent is needed for a person with disability who has a lawful guardian, as a category parallel to a child. The app shows both provisions as amended, with the original text available. |
| s. 44(2) omits s. 43A IT Act in Phase 3; s. 44(3) amended s. 8(1)(j) RTI Act | s. 44(2)(a): "section 43A shall be omitted" (also s. 81 proviso and s. 87(2)(ob) of the IT Act). s. 44(2) is in Phase 3. s. 44(3) substitutes RTI s. 8(1)(j) with "information which relates to personal information;" and is in force from Phase 1. | **Confirmed.** s. 43A IT Act (and the SPDI Rules made under s. 87(2)(ob)) continue until 13 May 2027. |

## 3. Note: why commentators disagree on the 13th or the 14th

- G.S.R. 843(E) and G.S.R. 846(E) are both dated **13 November 2025**, and the gazette masthead reads "NEW DELHI, THURSDAY, NOVEMBER 13, 2025".
- The gazette ID is CG-DL-E-**14112025**-267647, and the digital signature is dated 14 November 2025. That is the upload date. It is why some read publication as the 14th.
- The Act notification says "one year from" and "eighteen months from" the date of publication. The Rules say "after". Some apply s. 9 of the General Clauses Act, 1897 ("from" excludes the first day) and reach the 14th.
- **Conclusion: the 13th.** The gazette date printed on the instrument is the date of publication. The Government itself (PIB, 14 Nov 2026) states Phase 2 started on 13 November 2026 and Phase 3 starts on 13 May 2027. Advise clients to be ready by 12 May 2027. The one-day point has no practical value and only creates risk.

## 4. Official corrections applied to the law text

| Instrument | Change | Where |
|---|---|---|
| G.S.R. 892(E) | "of this Gazette" → "in the Official Gazette" (twice) | Rule 1(3), 1(4) |
| G.S.R. 892(E) | "Department" → "Departments" | Rule 13(5) |
| G.S.R. 892(E) | "given in such" → "given in such order" | Rule 23(1) |
| G.S.R. 892(E) | "everybody" → "every body"; "(18 or 2013)" → "(18 of 2013)" | First Schedule, Part B item 11(c); Note (d) |
| G.S.R. 892(E) | "." → ";" and clauses re-lettered (a) to (g) | Fourth Schedule, Note |
| S.O. 5458(E) | "child or a person with disability," → "child or of a person with disability" | Act s. 9(1) |
| S.O. 5458(E) | "audit" → "data audit" | Act s. 10(2)(c)(ii) |

Corrigendum items 3(c)–(e) refer to page and line numbers of the gazette. The page/line mapping used here is: page 24 = Rule 1; page 29 = Rule 13; page 32 = Rule 23; page 34 = First Schedule Part B; page 38 = Fourth Schedule Note. Each target text occurs once, so the mapping is unambiguous.

## 5. Drafting points in the official text (shown to the learner as open questions)

- **Rule 14(3)** reads "shall prominently publish … within a reasonable period not exceeding ninety days under its grievance redressal system for responding to the grievances". The object of "publish" is missing. The sensible reading is that each Data Fiduciary and Consent Manager must publish the period (not exceeding 90 days) within which it will respond to grievances. Tagged **Interpretation**.
- **Rule 6(1)(e)** (retain logs and personal data for one year for security purposes) and **Rule 8(3)** (retain personal data, traffic data and logs for a minimum of one year for Seventh Schedule purposes) overlap and are worded differently. Rule 8's illustration says the data must be kept "even if X deletes her account". Tagged **Interpretation** where the app discusses how this fits with s. 8(7) and s. 12(3).
- **Rule 13(5)** says "Ministry of Electronics and Technology" (sic). The corrigendum did not change this.
- **Fourth Schedule Part A, item 4** refers to "such institution, crèche or centre" when the class is an individual. Not corrected.
- **Rule 19** has no sub-rule numbers in its heading line; sub-rules (1) to (9) follow. Rule 19(9) sets a six-month time limit for Board inquiries, extendable by three months at a time.

## 6. Sector instruments: confirmed from official pages

| Instrument | Date | Official source | Used for |
|---|---|---|---|
| CERT-In Directions under s. 70B(6) IT Act, No. 20(3)/2022-CERT-In | 28 April 2022 | cert-in.org.in | Report cyber incidents to CERT-In within 6 hours; logs kept for a rolling 180 days within India |
| IRDAI Information and Cyber Security Guidelines, 2023 | 24 April 2023 | irdai.gov.in (as cited in the circular below) | Insurer incident reporting |
| IRDAI circular IRDAI/GA&HR/CIR/MISC/128/06/2023, "Reporting of Cyber Security Incidents by Regulated Entities" | 13 June 2023 | irdai.gov.in | Report to CERT-In within 6 hours with a copy to IRDAI; details to IRDAI within 24 hours |
| SEBI circular SEBI/HO/ITD-1/ITD_CSC_EXT/P/CIR/2024/113, Cybersecurity and Cyber Resilience Framework (CSCRF) for SEBI Regulated Entities | 20 August 2024 | sebi.gov.in | Cited by title and date only. Detailed clauses not checked. |
| Reserve Bank of India (Digital Lending) Directions, 2025 | 8 May 2025 (press release) | rbi.org.in | Cited by title and date only. Detailed clauses not checked. |

## 7. Left out because they could not be confirmed from an official page tonight

- RBI Master Direction on Information Technology Governance, Risk, Controls and Assurance Practices (reported as 7 November 2023), including its incident reporting timelines.
- RBI Master Direction on Outsourcing of Information Technology Services (reported as 10 April 2023).
- Any RBI 2–6 hour cyber incident reporting requirement for banks or NBFCs.
- Detailed SEBI CSCRF requirements, such as log retention periods and incident reporting timelines.
- RBI KYC Master Direction record retention periods. The Act's own illustration to s. 8(7) refers to banking law that requires identity records to be kept for ten years after account closure; the app cites the illustration, not the RBI text.
- Any notification under s. 16(1) (restricted countries), s. 17(2)(a), s. 17(3) (startups), s. 17(5), s. 9(5) or s. 10(1). None was found.

## 8. Corrections made during the content review (section 9 second review)

Two independent reviewers (separate subagents) checked the content against `content/law/act.json` and `content/law/rules.json`, on 22 December 2026.

- **Part A:** 120 questions (including all 50 mock questions), 102 drills and 82 lesson checks in full; all cards, boardroom items, mistakes, scenarios and CXO texts. **0 wrong keyed answers.** 5 imprecise, 10 notes.
- **Part B:** 60 questions, 24 labs (161 planted errors and 82 decoys), 10 consistency conflicts, 3 build-order drills and 92 client questions in full; cards and lesson bodies skimmed. **1 error.** 6 imprecise, 14 notes.

| Item | Finding | Correction |
|---|---|---|
| bf-15 (final test) | Keyed "Wrong" for a memo excluding scraped profiles. The s. 3 illustration excludes a person's own public posts. | Question now covers posts by others as well; keyed answer "Partly wrong", with the s. 3(c)(ii) explanation. |
| lab-gp-3 s2; d-rights client question | Applied the Rule 14(3) 90-day cap to rights requests. | The Act sets no deadline for requests; Rule 14(3) caps grievance periods. |
| m-12 | Same point as above. | Same correction. |
| lab-br-1 s2 (decoy) | Paraphrase of s. 2(u) left out acquisition, use and destruction. | Passage completed. |
| lab-gv-1 s10 (decoy) | s. 8(7) summary left out the withdrawal trigger and processor erasure. | Passage completed. |
| lab-ch-1 s17 | A true statement was rated Major. | Rerated Minor, as a planning gap. |
| lab-ch-1 s2 (decoy why) | "s. 3 onwards start 13 May 2027" was overstated. | Phase dates corrected. |
| m1-07, c2-15 | Cited a "s. 6(4) proviso". | Cited s. 6(5). |
| br-03 | "The Act refers to each instance." | Stated as our reading of s. 33 and the Schedule. |
| d2-l3 check | "Valid only for account opening" left out advice. | Keyed option now says account opening and advice; tagged Interpretation. |
| Sensitivity as a penalty factor (common, summary, day01, day03) | s. 33(2)(b) says "type and nature". | Reworded. |
| Guardian of a person with disability (law-d5, day05) | Only a court appointment was mentioned. | Court, designated authority or local level committee (Rule 11). |
| sc-d3-1 | "Reasonable time" was attached to erasure. | s. 6(6) applies it to ceasing processing; there is no erasure deadline. |
| law-d4 card | "A notice reduces the penalty." | Stated as a factor the Board must weigh (s. 33(2)(e)). |
| sc-d7-1 | "Most of Chapter II and III" understated the exemption. | Exact s. 17(1) scope stated. |
| cx-3 | a4 also conflicts with b2. | Added to that conflict. |
| lab-gp-2 s11 / lab-gp-3 s9 | Same defect rated Minor and Major. | Both rated Major. |
| lab-fx-1 s6 (decoy) | Rated "Compliant" on half the Rule 7 duty. | Customer notice added to the passage. |
| lab-br-1 s10 | Law stated where it is practice. | Tagged Interpretation. |
| b11-10, b9-05, lab-ap-1 s11, lab-aa-1, lab-dp-1 | Citation or wording points. | Corrected. |

**Known limitation, not changed:**
- The Act's commencement dates come from notification G.S.R. 843(E). The app has no citation ID for it, so these points cite Rule 1(4), the matching Rules phase.
- Two points are interpretation, not text: "maximum per breach" and "unbundled consent". The lessons and DECISIONS.md tag them as Interpretation.
