# Research notes: sources behind the scoring

These are notes for you to read and check. They are **not** a write-up. Open the links, read them yourself, and describe what you learned in your own words.

| Finding | Source | Where it's used |
|---|---|---|
| Sunglasses lowered likeability in a study of 60,000+ ratings of 800 photos. A smile with teeth helped likeability most. Regular glasses were fine. | Photofeeler study, reported by MarketingProfs and Buffer — https://marketingprofs.com/charts/2015/27361/the-keys-to-an-effective-profile-photo , https://buffer.com/library/best-profile-picture-science-research-psychology | sunglasses penalty + 6.5 cap; expression weight 16; smile scored highest |
| Direct eye contact in profile photos leads to higher trust scores; obstructions, mirror photos and awkward selfie angles hurt | Photofeeler blog — https://blog.photofeeler.com/?p=9014 | eye contact in expression score; mirror selfie and camera angle penalties |
| 68% of surveyed Hinge users said the most important thing in a first photo is clearly seeing the person's face | Hinge user poll, reported by PureWow/AOL — https://www.aol.com/biggest-turn-off-online-dating-130000420.html | face visibility is the biggest weight (22) |
| Hinge's expert advice for the first photo: no group shots, no sunglasses or heavy filters, good lighting | Logan Ury (Hinge) via The Everygirl and Narcity — https://theeverygirl.com/hinge-expert-dating-app-profile-checklist/ , https://www.narcity.com/best-photos-to-use-on-hinge-according-to-a-dating-app-expert | group cap, filter penalties, lighting weight |
| Tinder recommends photos that feature you and are in focus, without sunglasses | Tinder FAQ, summarised at https://roast.dating/blog/how-to-take-good-pictures-for-tinder | focus weight, sunglasses |
| Flash photos rated worse; photos with shallow depth of field rated best (OkCupid, 552,000 photos) | OkTrends, archived at https://gwern.net/doc/psychology/okcupid/dontbeuglybyaccident.html | flash penalty; "background softly blurred" bonus |
| Selfies taken in bathrooms performed poorly | OkCupid data via Yahoo — https://www.yahoo.com/lifestyle/how-to-make-your-dating-1351558497312822.html | messy background / mirror selfie penalties |

## Choices made without a study (be honest about these in the call)

- **Exact weight numbers** are judgement calls based on the sources' priorities: face first, then expression, then the technical basics. They are not fitted on real swipe data. With real DatePe data, you'd tune them by checking which photos actually get likes.
- **Thresholds** (blur, exposure, face size) were calibrated on test images: a sharp portrait, plus darkened, blurred, tiny-face and group versions of it. They should be re-checked on real user photos.
- **The rule of thirds** (eyes about one-third from the top) and the 4:5 crop come from standard portrait photography and the tall card shape dating apps use.
