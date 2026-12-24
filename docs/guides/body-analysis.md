# Body analysis

**The rule: the verdict comes from the weight and waist trends, never from the body fat figure.** The tape's body fat estimate is off by several points and poor at following a short change, so it is shown as a range and nothing is decided from it.

## Single points of truth

- **`packages/shared/src/utils/bodyAnalysis.ts`** holds every formula, limit and threshold. Screens (`apps/app/app/(tabs)/weight/{analysis,profile,measure}.tsx`, `src/components/body/`) only render what it returns.
- **Calories come from `macroTargets`**, the same function the target calculator in Settings uses. Never write a second calorie formula.
- Limits per measurement are in `BODY_SIZE_LIMITS` and `backend/models/body.go`; change both.
- Everything is stored in **centimetres**, one entry per day, with the day the person recorded (`logged_on`). Measurements are as private as body weight: friends never see them.

## Body fat

| Has | Equation |
|---|---|
| waist, neck, height (and hips for women) | US Navy, Hodgdon and Beckett |
| waist and height only | [Relative Fat Mass](https://pmc.ncbi.nlm.nih.gov/articles/PMC6054651) |

Shown as ±4 points: against DXA the Navy equation had a standard error of [3.3 to 4.1 points](https://pmc.ncbi.nlm.nih.gov/articles/PMC10282178). A result outside 3 to 65% is a mistyped figure and is not shown. Arm, chest and thigh are for progress only; they enter no equation.

## The verdict

- Weight: a line through the last 28 days of weigh-ins in the phase, with at least 4 weigh-ins across 14 days. Before that there is no verdict.
- Waist: last against first in the phase (up to 84 days), at least 14 days apart, compared with the weight over the same days.
- Pace a week: bulk 0.25 to 0.5% of body weight ([Iraki 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6680710)), cut 0.5 to 1% ([Helms 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC4033492)).
- 0.85% of body weight is taken as about 1 cm of waist, from [a weight loss study in women](https://www.nature.com/articles/0800377). Using it for men and for gaining is our extrapolation.
- **Our own judgment, not from a study:** a waist change under 1 cm is noise ([measuring twice is off by 0.7 cm or more](https://www.cambridge.org/core/product/A92F39494EFCF5CE236AE42B9B229302/core-reader)), "mostly fat" starts at 80% of the waist growth pure fat would give, and a pace within 0.1 points of the range counts as in it.
- The calorie advice assumes 7,700 kcal per kg and stays between 100 and 300 kcal.

## Safety

No cut is suggested under a BMI of 18.5, calories are for adults only, and the disclaimer stays on the analysis screen. Copy says "probably": this is an estimate, not a diagnosis.
