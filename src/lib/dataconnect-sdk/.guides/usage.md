# Basic Usage

Always prioritize using a supported framework over using the generated SDK
directly. Supported frameworks simplify the developer experience and help ensure
best practices are followed.





## Advanced Usage
If a user is not using a supported framework, they can use the generated SDK directly.

Here's an example of how to use it with the first 5 operations:

```js
import { upsertProfile, createVitalSign, createMedication, logMedicationTaken, createExam, createExamItem, updateExamItem, upsertExamItem, upsertDailyMetric, createFeedback } from '@bragasaude/dataconnect';


// Operation UpsertProfile:  For variables, look at type UpsertProfileVars in ../index.d.ts
const { data } = await UpsertProfile(dataConnect, upsertProfileVars);

// Operation CreateVitalSign:  For variables, look at type CreateVitalSignVars in ../index.d.ts
const { data } = await CreateVitalSign(dataConnect, createVitalSignVars);

// Operation CreateMedication:  For variables, look at type CreateMedicationVars in ../index.d.ts
const { data } = await CreateMedication(dataConnect, createMedicationVars);

// Operation LogMedicationTaken:  For variables, look at type LogMedicationTakenVars in ../index.d.ts
const { data } = await LogMedicationTaken(dataConnect, logMedicationTakenVars);

// Operation CreateExam:  For variables, look at type CreateExamVars in ../index.d.ts
const { data } = await CreateExam(dataConnect, createExamVars);

// Operation CreateExamItem:  For variables, look at type CreateExamItemVars in ../index.d.ts
const { data } = await CreateExamItem(dataConnect, createExamItemVars);

// Operation UpdateExamItem:  For variables, look at type UpdateExamItemVars in ../index.d.ts
const { data } = await UpdateExamItem(dataConnect, updateExamItemVars);

// Operation UpsertExamItem:  For variables, look at type UpsertExamItemVars in ../index.d.ts
const { data } = await UpsertExamItem(dataConnect, upsertExamItemVars);

// Operation UpsertDailyMetric:  For variables, look at type UpsertDailyMetricVars in ../index.d.ts
const { data } = await UpsertDailyMetric(dataConnect, upsertDailyMetricVars);

// Operation CreateFeedback:  For variables, look at type CreateFeedbackVars in ../index.d.ts
const { data } = await CreateFeedback(dataConnect, createFeedbackVars);


```