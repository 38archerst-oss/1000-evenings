# Derived meal responses

`meal_responses.csv` (from `../analyse_meals.py`) and `daily_profiles.csv` (from `../analyse_daily.py`) are made from four open datasets. Credit is required by their licences:

- **BIG IDEAs Lab Glycemic Variability and Wearable Device Data, v1.1.2.** Cho P, Kim J, Bent B, Dunn J. PhysioNet (2023). https://doi.org/10.13026/zthx-5212. Licence: Open Data Commons Attribution License v1.0.
- **Hall H, Perelman D, Breschi A, et al. "Glucotypes reveal new patterns of glucose dysregulation."** PLoS Biology 16(7): e2005143 (2018). Supporting data S15. Licence: CC BY 4.0.
- **Colás A, Vigil L, Vargas B, et al. "Detrended Fluctuation Analysis in the prediction of type 2 diabetes mellitus in patients at risk: Model optimization and comparison with other metrics."** PLoS ONE 14(12): e0225817 (2019). Supporting file S1. Licence: CC BY 4.0.
- **Shah 2019.** The source of the data is the Jaeb Center for Health Research, "Continuous Glucose Monitoring Profiles in Healthy Nondiabetic Participants" (Shah VN, DuBose SN, Li Z, et al. J Clin Endocrinol Metab 2019;104(10):4356-4364), public dataset CGMND retrieved from https://public.jaeb.org/dataset/559. The analyses, content and conclusions presented herein are solely the responsibility of 1000 Evenings and have not been reviewed or approved by the study group or sponsor.

The raw files are not stored in git (`tools/cgm/data/`); the script downloads nothing, so fetch them as described in `docs/cgm-open-data.md`.
