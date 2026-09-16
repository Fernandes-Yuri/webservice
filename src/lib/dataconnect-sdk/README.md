# Generated TypeScript README
This README will guide you through the process of using the generated JavaScript SDK package for the connector `default`. It will also provide examples on how to use your generated SDK to call your Data Connect queries and mutations.

***NOTE:** This README is generated alongside the generated SDK. If you make changes to this file, they will be overwritten when the SDK is regenerated.*

# Table of Contents
- [**Overview**](#generated-javascript-readme)
- [**Accessing the connector**](#accessing-the-connector)
  - [*Connecting to the local Emulator*](#connecting-to-the-local-emulator)
- [**Queries**](#queries)
  - [*GetExamsByUser*](#getexamsbyuser)
  - [*GetExamItemsByUser*](#getexamitemsbyuser)
  - [*GetProfile*](#getprofile)
  - [*GetVitalSigns*](#getvitalsigns)
  - [*GetMedications*](#getmedications)
  - [*GetMedicationLogsToday*](#getmedicationlogstoday)
  - [*GetExams*](#getexams)
  - [*GetClinicalReferences*](#getclinicalreferences)
  - [*GetFeedbacks*](#getfeedbacks)
  - [*GetDailyMetrics*](#getdailymetrics)
  - [*GetMyLeagueRanking*](#getmyleagueranking)
  - [*GetMyLeagueMembership*](#getmyleaguemembership)
  - [*GetActiveLeagueCycle*](#getactiveleaguecycle)
  - [*GetActiveLeagueCycles*](#getactiveleaguecycles)
  - [*GetActiveCyclesGroupedByLevel*](#getactivecyclesgroupedbylevel)
  - [*GetRankedMemberships*](#getrankedmemberships)
  - [*GetLeagueMembershipsByCycle*](#getleaguemembershipsbycycle)
  - [*GetGlobalFeed*](#getglobalfeed)
  - [*GetPostReactions*](#getpostreactions)
  - [*GetFamilyBindingsForPatient*](#getfamilybindingsforpatient)
  - [*GetFamilyBindingsForCaregiver*](#getfamilybindingsforcaregiver)
  - [*FindFamilyBindingByCode*](#findfamilybindingbycode)
  - [*GetFamilyMessages*](#getfamilymessages)
  - [*GetPatientVitalSigns*](#getpatientvitalsigns)
  - [*GetPatientProfile*](#getpatientprofile)
- [**Mutations**](#mutations)
  - [*UpsertProfile*](#upsertprofile)
  - [*CreateVitalSign*](#createvitalsign)
  - [*CreateMedication*](#createmedication)
  - [*LogMedicationTaken*](#logmedicationtaken)
  - [*CreateExam*](#createexam)
  - [*CreateExamItem*](#createexamitem)
  - [*UpdateExamItem*](#updateexamitem)
  - [*UpsertExamItem*](#upsertexamitem)
  - [*UpsertDailyMetric*](#upsertdailymetric)
  - [*CreateFeedback*](#createfeedback)
  - [*UpdateProfileGamification*](#updateprofilegamification)
  - [*CreateLeagueCycle*](#createleaguecycle)
  - [*JoinLeagueCycle*](#joinleaguecycle)
  - [*UpdateLeagueMembershipXp*](#updateleaguemembershipxp)
  - [*UpdateLeagueMembershipOutcome*](#updateleaguemembershipoutcome)
  - [*CloseLeagueCycle*](#closeleaguecycle)
  - [*MarkCycleAsError*](#markcycleaserror)
  - [*IncrementUserXp*](#incrementuserxp)
  - [*CreateSocialPost*](#createsocialpost)
  - [*ReactToPost*](#reacttopost)
  - [*RemovePostReaction*](#removepostreaction)
  - [*CreateFamilyBinding*](#createfamilybinding)
  - [*AcceptFamilyBinding*](#acceptfamilybinding)
  - [*RevokeFamilyBinding*](#revokefamilybinding)
  - [*CreateFamilyMessage*](#createfamilymessage)
  - [*MarkFamilyMessageAsRead*](#markfamilymessageasread)
  - [*DeleteUserFeedbacks*](#deleteuserfeedbacks)
  - [*DeleteFamilyBindingsByUserId*](#deletefamilybindingsbyuserid)
  - [*DeleteProfile*](#deleteprofile)
  - [*LogUserDeletion*](#loguserdeletion)

# Accessing the connector
A connector is a collection of Queries and Mutations. One SDK is generated for each connector - this SDK is generated for the connector `default`. You can find more information about connectors in the [Data Connect documentation](https://firebase.google.com/docs/data-connect#how-does).

You can use this generated SDK by importing from the package `@bragasaude/dataconnect` as shown below. Both CommonJS and ESM imports are supported.

You can also follow the instructions from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#set-client).

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@bragasaude/dataconnect';

const dataConnect = getDataConnect(connectorConfig);
```

## Connecting to the local Emulator
By default, the connector will connect to the production service.

To connect to the emulator, you can use the following code.
You can also follow the emulator instructions from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#instrument-clients).

```typescript
import { connectDataConnectEmulator, getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@bragasaude/dataconnect';

const dataConnect = getDataConnect(connectorConfig);
connectDataConnectEmulator(dataConnect, 'localhost', 9399);
```

After it's initialized, you can call your Data Connect [queries](#queries) and [mutations](#mutations) from your generated SDK.

# Queries

There are two ways to execute a Data Connect Query using the generated Web SDK:
- Using a Query Reference function, which returns a `QueryRef`
  - The `QueryRef` can be used as an argument to `executeQuery()`, which will execute the Query and return a `QueryPromise`
- Using an action shortcut function, which returns a `QueryPromise`
  - Calling the action shortcut function will execute the Query and return a `QueryPromise`

The following is true for both the action shortcut function and the `QueryRef` function:
- The `QueryPromise` returned will resolve to the result of the Query once it has finished executing
- If the Query accepts arguments, both the action shortcut function and the `QueryRef` function accept a single argument: an object that contains all the required variables (and the optional variables) for the Query
- Both functions can be called with or without passing in a `DataConnect` instance as an argument. If no `DataConnect` argument is passed in, then the generated SDK will call `getDataConnect(connectorConfig)` behind the scenes for you.

Below are examples of how to use the `default` connector's generated functions to execute each query. You can also follow the examples from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#using-queries).

## GetExamsByUser
You can execute the `GetExamsByUser` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getExamsByUser(vars: GetExamsByUserVariables, options?: ExecuteQueryOptions): QueryPromise<GetExamsByUserData, GetExamsByUserVariables>;

interface GetExamsByUserRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetExamsByUserVariables): QueryRef<GetExamsByUserData, GetExamsByUserVariables>;
}
export const getExamsByUserRef: GetExamsByUserRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getExamsByUser(dc: DataConnect, vars: GetExamsByUserVariables, options?: ExecuteQueryOptions): QueryPromise<GetExamsByUserData, GetExamsByUserVariables>;

interface GetExamsByUserRef {
  ...
  (dc: DataConnect, vars: GetExamsByUserVariables): QueryRef<GetExamsByUserData, GetExamsByUserVariables>;
}
export const getExamsByUserRef: GetExamsByUserRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getExamsByUserRef:
```typescript
const name = getExamsByUserRef.operationName;
console.log(name);
```

### Variables
The `GetExamsByUser` query requires an argument of type `GetExamsByUserVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetExamsByUserVariables {
  userId: string;
}
```
### Return Type
Recall that executing the `GetExamsByUser` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetExamsByUserData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetExamsByUserData {
  exams: ({
    id: UUIDString;
    title: string;
    category: string;
    examDate: DateString;
    fileUrl: string;
    status: string;
    createdAt?: TimestampString | null;
    aiExtractedData?: string | null;
  } & Exam_Key)[];
}
```
### Using `GetExamsByUser`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getExamsByUser, GetExamsByUserVariables } from '@bragasaude/dataconnect';

// The `GetExamsByUser` query requires an argument of type `GetExamsByUserVariables`:
const getExamsByUserVars: GetExamsByUserVariables = {
  userId: ..., 
};

// Call the `getExamsByUser()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getExamsByUser(getExamsByUserVars);
// Variables can be defined inline as well.
const { data } = await getExamsByUser({ userId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getExamsByUser(dataConnect, getExamsByUserVars);

console.log(data.exams);

// Or, you can use the `Promise` API.
getExamsByUser(getExamsByUserVars).then((response) => {
  const data = response.data;
  console.log(data.exams);
});
```

### Using `GetExamsByUser`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getExamsByUserRef, GetExamsByUserVariables } from '@bragasaude/dataconnect';

// The `GetExamsByUser` query requires an argument of type `GetExamsByUserVariables`:
const getExamsByUserVars: GetExamsByUserVariables = {
  userId: ..., 
};

// Call the `getExamsByUserRef()` function to get a reference to the query.
const ref = getExamsByUserRef(getExamsByUserVars);
// Variables can be defined inline as well.
const ref = getExamsByUserRef({ userId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getExamsByUserRef(dataConnect, getExamsByUserVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.exams);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.exams);
});
```

## GetExamItemsByUser
You can execute the `GetExamItemsByUser` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getExamItemsByUser(vars: GetExamItemsByUserVariables, options?: ExecuteQueryOptions): QueryPromise<GetExamItemsByUserData, GetExamItemsByUserVariables>;

interface GetExamItemsByUserRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetExamItemsByUserVariables): QueryRef<GetExamItemsByUserData, GetExamItemsByUserVariables>;
}
export const getExamItemsByUserRef: GetExamItemsByUserRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getExamItemsByUser(dc: DataConnect, vars: GetExamItemsByUserVariables, options?: ExecuteQueryOptions): QueryPromise<GetExamItemsByUserData, GetExamItemsByUserVariables>;

interface GetExamItemsByUserRef {
  ...
  (dc: DataConnect, vars: GetExamItemsByUserVariables): QueryRef<GetExamItemsByUserData, GetExamItemsByUserVariables>;
}
export const getExamItemsByUserRef: GetExamItemsByUserRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getExamItemsByUserRef:
```typescript
const name = getExamItemsByUserRef.operationName;
console.log(name);
```

### Variables
The `GetExamItemsByUser` query requires an argument of type `GetExamItemsByUserVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetExamItemsByUserVariables {
  userId: string;
}
```
### Return Type
Recall that executing the `GetExamItemsByUser` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetExamItemsByUserData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetExamItemsByUserData {
  examItems: ({
    id: UUIDString;
    itemKey: string;
    itemName: string;
    valueNumeric?: number | null;
    valueText?: string | null;
    unit?: string | null;
    referenceText?: string | null;
    status?: string | null;
    measuredAt?: TimestampString | null;
    exam: {
      id: UUIDString;
    } & Exam_Key;
    user: {
      id: string;
    } & Profile_Key;
  } & ExamItem_Key)[];
}
```
### Using `GetExamItemsByUser`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getExamItemsByUser, GetExamItemsByUserVariables } from '@bragasaude/dataconnect';

// The `GetExamItemsByUser` query requires an argument of type `GetExamItemsByUserVariables`:
const getExamItemsByUserVars: GetExamItemsByUserVariables = {
  userId: ..., 
};

// Call the `getExamItemsByUser()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getExamItemsByUser(getExamItemsByUserVars);
// Variables can be defined inline as well.
const { data } = await getExamItemsByUser({ userId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getExamItemsByUser(dataConnect, getExamItemsByUserVars);

console.log(data.examItems);

// Or, you can use the `Promise` API.
getExamItemsByUser(getExamItemsByUserVars).then((response) => {
  const data = response.data;
  console.log(data.examItems);
});
```

### Using `GetExamItemsByUser`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getExamItemsByUserRef, GetExamItemsByUserVariables } from '@bragasaude/dataconnect';

// The `GetExamItemsByUser` query requires an argument of type `GetExamItemsByUserVariables`:
const getExamItemsByUserVars: GetExamItemsByUserVariables = {
  userId: ..., 
};

// Call the `getExamItemsByUserRef()` function to get a reference to the query.
const ref = getExamItemsByUserRef(getExamItemsByUserVars);
// Variables can be defined inline as well.
const ref = getExamItemsByUserRef({ userId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getExamItemsByUserRef(dataConnect, getExamItemsByUserVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.examItems);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.examItems);
});
```

## GetProfile
You can execute the `GetProfile` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getProfile(vars: GetProfileVariables, options?: ExecuteQueryOptions): QueryPromise<GetProfileData, GetProfileVariables>;

interface GetProfileRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetProfileVariables): QueryRef<GetProfileData, GetProfileVariables>;
}
export const getProfileRef: GetProfileRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getProfile(dc: DataConnect, vars: GetProfileVariables, options?: ExecuteQueryOptions): QueryPromise<GetProfileData, GetProfileVariables>;

interface GetProfileRef {
  ...
  (dc: DataConnect, vars: GetProfileVariables): QueryRef<GetProfileData, GetProfileVariables>;
}
export const getProfileRef: GetProfileRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getProfileRef:
```typescript
const name = getProfileRef.operationName;
console.log(name);
```

### Variables
The `GetProfile` query requires an argument of type `GetProfileVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetProfileVariables {
  id: string;
}
```
### Return Type
Recall that executing the `GetProfile` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetProfileData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetProfileData {
  profile?: {
    id: string;
    fullName: string;
    birthDate?: DateString | null;
    gender?: string | null;
    height?: number | null;
    weight?: number | null;
    isSmoker?: boolean | null;
    hasDiabetes?: boolean | null;
    hasHypertension?: boolean | null;
    hasThyroidIssue?: boolean | null;
    hasRenalIssue?: boolean | null;
    hasBoneIssue?: boolean | null;
    hasMuscularIssue?: boolean | null;
    hydrationTargetMl?: number | null;
    dailyCalorieTarget?: number | null;
    stepGoal?: number | null;
    weightGoal?: number | null;
    sleepStartTime?: string | null;
    sleepEndTime?: string | null;
    emergencyContactName?: string | null;
    emergencyContactRelation?: string | null;
    emergencyContactPhone?: string | null;
    consentAcceptedAt?: TimestampString | null;
    notificationsEnabled?: boolean | null;
    locationEnabled?: boolean | null;
    currentXp?: number | null;
    totalXp?: number | null;
    currentLevel?: number | null;
    currentStreak?: number | null;
    lastXpAt?: TimestampString | null;
    showInFeed?: boolean | null;
    userRole?: string | null;
    caregiverMode?: string | null;
    avatarIdentifier?: string | null;
  } & Profile_Key;
}
```
### Using `GetProfile`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getProfile, GetProfileVariables } from '@bragasaude/dataconnect';

// The `GetProfile` query requires an argument of type `GetProfileVariables`:
const getProfileVars: GetProfileVariables = {
  id: ..., 
};

// Call the `getProfile()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getProfile(getProfileVars);
// Variables can be defined inline as well.
const { data } = await getProfile({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getProfile(dataConnect, getProfileVars);

console.log(data.profile);

// Or, you can use the `Promise` API.
getProfile(getProfileVars).then((response) => {
  const data = response.data;
  console.log(data.profile);
});
```

### Using `GetProfile`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getProfileRef, GetProfileVariables } from '@bragasaude/dataconnect';

// The `GetProfile` query requires an argument of type `GetProfileVariables`:
const getProfileVars: GetProfileVariables = {
  id: ..., 
};

// Call the `getProfileRef()` function to get a reference to the query.
const ref = getProfileRef(getProfileVars);
// Variables can be defined inline as well.
const ref = getProfileRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getProfileRef(dataConnect, getProfileVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.profile);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.profile);
});
```

## GetVitalSigns
You can execute the `GetVitalSigns` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getVitalSigns(vars: GetVitalSignsVariables, options?: ExecuteQueryOptions): QueryPromise<GetVitalSignsData, GetVitalSignsVariables>;

interface GetVitalSignsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetVitalSignsVariables): QueryRef<GetVitalSignsData, GetVitalSignsVariables>;
}
export const getVitalSignsRef: GetVitalSignsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getVitalSigns(dc: DataConnect, vars: GetVitalSignsVariables, options?: ExecuteQueryOptions): QueryPromise<GetVitalSignsData, GetVitalSignsVariables>;

interface GetVitalSignsRef {
  ...
  (dc: DataConnect, vars: GetVitalSignsVariables): QueryRef<GetVitalSignsData, GetVitalSignsVariables>;
}
export const getVitalSignsRef: GetVitalSignsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getVitalSignsRef:
```typescript
const name = getVitalSignsRef.operationName;
console.log(name);
```

### Variables
The `GetVitalSigns` query requires an argument of type `GetVitalSignsVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetVitalSignsVariables {
  userId: string;
}
```
### Return Type
Recall that executing the `GetVitalSigns` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetVitalSignsData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetVitalSignsData {
  vitalSigns: ({
    id: UUIDString;
    systolicPressure?: number | null;
    diastolicPressure?: number | null;
    heartRate?: number | null;
    glucoseLevel?: number | null;
    glucoseType?: string | null;
    hydrationMl?: number | null;
    measuredAt: TimestampString;
  } & VitalSign_Key)[];
}
```
### Using `GetVitalSigns`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getVitalSigns, GetVitalSignsVariables } from '@bragasaude/dataconnect';

// The `GetVitalSigns` query requires an argument of type `GetVitalSignsVariables`:
const getVitalSignsVars: GetVitalSignsVariables = {
  userId: ..., 
};

// Call the `getVitalSigns()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getVitalSigns(getVitalSignsVars);
// Variables can be defined inline as well.
const { data } = await getVitalSigns({ userId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getVitalSigns(dataConnect, getVitalSignsVars);

console.log(data.vitalSigns);

// Or, you can use the `Promise` API.
getVitalSigns(getVitalSignsVars).then((response) => {
  const data = response.data;
  console.log(data.vitalSigns);
});
```

### Using `GetVitalSigns`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getVitalSignsRef, GetVitalSignsVariables } from '@bragasaude/dataconnect';

// The `GetVitalSigns` query requires an argument of type `GetVitalSignsVariables`:
const getVitalSignsVars: GetVitalSignsVariables = {
  userId: ..., 
};

// Call the `getVitalSignsRef()` function to get a reference to the query.
const ref = getVitalSignsRef(getVitalSignsVars);
// Variables can be defined inline as well.
const ref = getVitalSignsRef({ userId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getVitalSignsRef(dataConnect, getVitalSignsVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.vitalSigns);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.vitalSigns);
});
```

## GetMedications
You can execute the `GetMedications` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getMedications(vars: GetMedicationsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMedicationsData, GetMedicationsVariables>;

interface GetMedicationsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetMedicationsVariables): QueryRef<GetMedicationsData, GetMedicationsVariables>;
}
export const getMedicationsRef: GetMedicationsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMedications(dc: DataConnect, vars: GetMedicationsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMedicationsData, GetMedicationsVariables>;

interface GetMedicationsRef {
  ...
  (dc: DataConnect, vars: GetMedicationsVariables): QueryRef<GetMedicationsData, GetMedicationsVariables>;
}
export const getMedicationsRef: GetMedicationsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMedicationsRef:
```typescript
const name = getMedicationsRef.operationName;
console.log(name);
```

### Variables
The `GetMedications` query requires an argument of type `GetMedicationsVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetMedicationsVariables {
  userId: string;
}
```
### Return Type
Recall that executing the `GetMedications` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMedicationsData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMedicationsData {
  medications: ({
    id: UUIDString;
    name: string;
    dosageMg?: number | null;
    pillQuantity?: number | null;
    scheduleTime: string;
  } & Medication_Key)[];
}
```
### Using `GetMedications`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMedications, GetMedicationsVariables } from '@bragasaude/dataconnect';

// The `GetMedications` query requires an argument of type `GetMedicationsVariables`:
const getMedicationsVars: GetMedicationsVariables = {
  userId: ..., 
};

// Call the `getMedications()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMedications(getMedicationsVars);
// Variables can be defined inline as well.
const { data } = await getMedications({ userId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMedications(dataConnect, getMedicationsVars);

console.log(data.medications);

// Or, you can use the `Promise` API.
getMedications(getMedicationsVars).then((response) => {
  const data = response.data;
  console.log(data.medications);
});
```

### Using `GetMedications`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMedicationsRef, GetMedicationsVariables } from '@bragasaude/dataconnect';

// The `GetMedications` query requires an argument of type `GetMedicationsVariables`:
const getMedicationsVars: GetMedicationsVariables = {
  userId: ..., 
};

// Call the `getMedicationsRef()` function to get a reference to the query.
const ref = getMedicationsRef(getMedicationsVars);
// Variables can be defined inline as well.
const ref = getMedicationsRef({ userId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMedicationsRef(dataConnect, getMedicationsVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.medications);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.medications);
});
```

## GetMedicationLogsToday
You can execute the `GetMedicationLogsToday` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getMedicationLogsToday(vars: GetMedicationLogsTodayVariables, options?: ExecuteQueryOptions): QueryPromise<GetMedicationLogsTodayData, GetMedicationLogsTodayVariables>;

interface GetMedicationLogsTodayRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetMedicationLogsTodayVariables): QueryRef<GetMedicationLogsTodayData, GetMedicationLogsTodayVariables>;
}
export const getMedicationLogsTodayRef: GetMedicationLogsTodayRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMedicationLogsToday(dc: DataConnect, vars: GetMedicationLogsTodayVariables, options?: ExecuteQueryOptions): QueryPromise<GetMedicationLogsTodayData, GetMedicationLogsTodayVariables>;

interface GetMedicationLogsTodayRef {
  ...
  (dc: DataConnect, vars: GetMedicationLogsTodayVariables): QueryRef<GetMedicationLogsTodayData, GetMedicationLogsTodayVariables>;
}
export const getMedicationLogsTodayRef: GetMedicationLogsTodayRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMedicationLogsTodayRef:
```typescript
const name = getMedicationLogsTodayRef.operationName;
console.log(name);
```

### Variables
The `GetMedicationLogsToday` query requires an argument of type `GetMedicationLogsTodayVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetMedicationLogsTodayVariables {
  userId: string;
}
```
### Return Type
Recall that executing the `GetMedicationLogsToday` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMedicationLogsTodayData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMedicationLogsTodayData {
  medicationLogs: ({
    id: UUIDString;
    takenAt: TimestampString;
    medication: {
      id: UUIDString;
      name: string;
    } & Medication_Key;
  } & MedicationLog_Key)[];
}
```
### Using `GetMedicationLogsToday`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMedicationLogsToday, GetMedicationLogsTodayVariables } from '@bragasaude/dataconnect';

// The `GetMedicationLogsToday` query requires an argument of type `GetMedicationLogsTodayVariables`:
const getMedicationLogsTodayVars: GetMedicationLogsTodayVariables = {
  userId: ..., 
};

// Call the `getMedicationLogsToday()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMedicationLogsToday(getMedicationLogsTodayVars);
// Variables can be defined inline as well.
const { data } = await getMedicationLogsToday({ userId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMedicationLogsToday(dataConnect, getMedicationLogsTodayVars);

console.log(data.medicationLogs);

// Or, you can use the `Promise` API.
getMedicationLogsToday(getMedicationLogsTodayVars).then((response) => {
  const data = response.data;
  console.log(data.medicationLogs);
});
```

### Using `GetMedicationLogsToday`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMedicationLogsTodayRef, GetMedicationLogsTodayVariables } from '@bragasaude/dataconnect';

// The `GetMedicationLogsToday` query requires an argument of type `GetMedicationLogsTodayVariables`:
const getMedicationLogsTodayVars: GetMedicationLogsTodayVariables = {
  userId: ..., 
};

// Call the `getMedicationLogsTodayRef()` function to get a reference to the query.
const ref = getMedicationLogsTodayRef(getMedicationLogsTodayVars);
// Variables can be defined inline as well.
const ref = getMedicationLogsTodayRef({ userId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMedicationLogsTodayRef(dataConnect, getMedicationLogsTodayVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.medicationLogs);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.medicationLogs);
});
```

## GetExams
You can execute the `GetExams` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getExams(vars: GetExamsVariables, options?: ExecuteQueryOptions): QueryPromise<GetExamsData, GetExamsVariables>;

interface GetExamsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetExamsVariables): QueryRef<GetExamsData, GetExamsVariables>;
}
export const getExamsRef: GetExamsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getExams(dc: DataConnect, vars: GetExamsVariables, options?: ExecuteQueryOptions): QueryPromise<GetExamsData, GetExamsVariables>;

interface GetExamsRef {
  ...
  (dc: DataConnect, vars: GetExamsVariables): QueryRef<GetExamsData, GetExamsVariables>;
}
export const getExamsRef: GetExamsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getExamsRef:
```typescript
const name = getExamsRef.operationName;
console.log(name);
```

### Variables
The `GetExams` query requires an argument of type `GetExamsVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetExamsVariables {
  userId: string;
}
```
### Return Type
Recall that executing the `GetExams` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetExamsData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetExamsData {
  exams: ({
    id: UUIDString;
    title: string;
    category: string;
    examDate: DateString;
    fileUrl: string;
    status: string;
    aiExtractedData?: string | null;
    validationNotes?: string | null;
  } & Exam_Key)[];
}
```
### Using `GetExams`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getExams, GetExamsVariables } from '@bragasaude/dataconnect';

// The `GetExams` query requires an argument of type `GetExamsVariables`:
const getExamsVars: GetExamsVariables = {
  userId: ..., 
};

// Call the `getExams()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getExams(getExamsVars);
// Variables can be defined inline as well.
const { data } = await getExams({ userId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getExams(dataConnect, getExamsVars);

console.log(data.exams);

// Or, you can use the `Promise` API.
getExams(getExamsVars).then((response) => {
  const data = response.data;
  console.log(data.exams);
});
```

### Using `GetExams`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getExamsRef, GetExamsVariables } from '@bragasaude/dataconnect';

// The `GetExams` query requires an argument of type `GetExamsVariables`:
const getExamsVars: GetExamsVariables = {
  userId: ..., 
};

// Call the `getExamsRef()` function to get a reference to the query.
const ref = getExamsRef(getExamsVars);
// Variables can be defined inline as well.
const ref = getExamsRef({ userId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getExamsRef(dataConnect, getExamsVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.exams);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.exams);
});
```

## GetClinicalReferences
You can execute the `GetClinicalReferences` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getClinicalReferences(options?: ExecuteQueryOptions): QueryPromise<GetClinicalReferencesData, undefined>;

interface GetClinicalReferencesRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetClinicalReferencesData, undefined>;
}
export const getClinicalReferencesRef: GetClinicalReferencesRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getClinicalReferences(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetClinicalReferencesData, undefined>;

interface GetClinicalReferencesRef {
  ...
  (dc: DataConnect): QueryRef<GetClinicalReferencesData, undefined>;
}
export const getClinicalReferencesRef: GetClinicalReferencesRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getClinicalReferencesRef:
```typescript
const name = getClinicalReferencesRef.operationName;
console.log(name);
```

### Variables
The `GetClinicalReferences` query has no variables.
### Return Type
Recall that executing the `GetClinicalReferences` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetClinicalReferencesData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetClinicalReferencesData {
  clinicalReferences: ({
    itemKey: string;
    itemName: string;
    category: string;
    unit?: string | null;
    minTarget?: number | null;
    maxTarget?: number | null;
    minCritical?: number | null;
    maxCritical?: number | null;
    interpretationHint?: string | null;
  } & ClinicalReference_Key)[];
}
```
### Using `GetClinicalReferences`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getClinicalReferences } from '@bragasaude/dataconnect';


// Call the `getClinicalReferences()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getClinicalReferences();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getClinicalReferences(dataConnect);

console.log(data.clinicalReferences);

// Or, you can use the `Promise` API.
getClinicalReferences().then((response) => {
  const data = response.data;
  console.log(data.clinicalReferences);
});
```

### Using `GetClinicalReferences`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getClinicalReferencesRef } from '@bragasaude/dataconnect';


// Call the `getClinicalReferencesRef()` function to get a reference to the query.
const ref = getClinicalReferencesRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getClinicalReferencesRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.clinicalReferences);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.clinicalReferences);
});
```

## GetFeedbacks
You can execute the `GetFeedbacks` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getFeedbacks(vars: GetFeedbacksVariables, options?: ExecuteQueryOptions): QueryPromise<GetFeedbacksData, GetFeedbacksVariables>;

interface GetFeedbacksRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetFeedbacksVariables): QueryRef<GetFeedbacksData, GetFeedbacksVariables>;
}
export const getFeedbacksRef: GetFeedbacksRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getFeedbacks(dc: DataConnect, vars: GetFeedbacksVariables, options?: ExecuteQueryOptions): QueryPromise<GetFeedbacksData, GetFeedbacksVariables>;

interface GetFeedbacksRef {
  ...
  (dc: DataConnect, vars: GetFeedbacksVariables): QueryRef<GetFeedbacksData, GetFeedbacksVariables>;
}
export const getFeedbacksRef: GetFeedbacksRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getFeedbacksRef:
```typescript
const name = getFeedbacksRef.operationName;
console.log(name);
```

### Variables
The `GetFeedbacks` query requires an argument of type `GetFeedbacksVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetFeedbacksVariables {
  userId: string;
}
```
### Return Type
Recall that executing the `GetFeedbacks` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetFeedbacksData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetFeedbacksData {
  feedbacks: ({
    id: UUIDString;
    userId?: string | null;
    userEmail?: string | null;
    userName?: string | null;
    category: string;
    title?: string | null;
    message: string;
    inputMethod?: string | null;
    appVersion?: string | null;
    deviceInfo?: string | null;
    status: string;
    createdAt: TimestampString;
  } & Feedback_Key)[];
}
```
### Using `GetFeedbacks`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getFeedbacks, GetFeedbacksVariables } from '@bragasaude/dataconnect';

// The `GetFeedbacks` query requires an argument of type `GetFeedbacksVariables`:
const getFeedbacksVars: GetFeedbacksVariables = {
  userId: ..., 
};

// Call the `getFeedbacks()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getFeedbacks(getFeedbacksVars);
// Variables can be defined inline as well.
const { data } = await getFeedbacks({ userId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getFeedbacks(dataConnect, getFeedbacksVars);

console.log(data.feedbacks);

// Or, you can use the `Promise` API.
getFeedbacks(getFeedbacksVars).then((response) => {
  const data = response.data;
  console.log(data.feedbacks);
});
```

### Using `GetFeedbacks`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getFeedbacksRef, GetFeedbacksVariables } from '@bragasaude/dataconnect';

// The `GetFeedbacks` query requires an argument of type `GetFeedbacksVariables`:
const getFeedbacksVars: GetFeedbacksVariables = {
  userId: ..., 
};

// Call the `getFeedbacksRef()` function to get a reference to the query.
const ref = getFeedbacksRef(getFeedbacksVars);
// Variables can be defined inline as well.
const ref = getFeedbacksRef({ userId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getFeedbacksRef(dataConnect, getFeedbacksVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.feedbacks);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.feedbacks);
});
```

## GetDailyMetrics
You can execute the `GetDailyMetrics` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getDailyMetrics(vars: GetDailyMetricsVariables, options?: ExecuteQueryOptions): QueryPromise<GetDailyMetricsData, GetDailyMetricsVariables>;

interface GetDailyMetricsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetDailyMetricsVariables): QueryRef<GetDailyMetricsData, GetDailyMetricsVariables>;
}
export const getDailyMetricsRef: GetDailyMetricsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getDailyMetrics(dc: DataConnect, vars: GetDailyMetricsVariables, options?: ExecuteQueryOptions): QueryPromise<GetDailyMetricsData, GetDailyMetricsVariables>;

interface GetDailyMetricsRef {
  ...
  (dc: DataConnect, vars: GetDailyMetricsVariables): QueryRef<GetDailyMetricsData, GetDailyMetricsVariables>;
}
export const getDailyMetricsRef: GetDailyMetricsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getDailyMetricsRef:
```typescript
const name = getDailyMetricsRef.operationName;
console.log(name);
```

### Variables
The `GetDailyMetrics` query requires an argument of type `GetDailyMetricsVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetDailyMetricsVariables {
  userId: string;
}
```
### Return Type
Recall that executing the `GetDailyMetrics` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetDailyMetricsData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetDailyMetricsData {
  dailyMetrics: ({
    id: UUIDString;
    date: DateString;
    steps: number;
    distanceMeters: number;
    distanceGpsMeters?: number | null;
    distanceStepsMeters?: number | null;
    distanceFinalMeters?: number | null;
    reliabilityScore?: number | null;
    caloriesBurned: number;
    activeMinutes: number;
  } & DailyMetric_Key)[];
}
```
### Using `GetDailyMetrics`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getDailyMetrics, GetDailyMetricsVariables } from '@bragasaude/dataconnect';

// The `GetDailyMetrics` query requires an argument of type `GetDailyMetricsVariables`:
const getDailyMetricsVars: GetDailyMetricsVariables = {
  userId: ..., 
};

// Call the `getDailyMetrics()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getDailyMetrics(getDailyMetricsVars);
// Variables can be defined inline as well.
const { data } = await getDailyMetrics({ userId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getDailyMetrics(dataConnect, getDailyMetricsVars);

console.log(data.dailyMetrics);

// Or, you can use the `Promise` API.
getDailyMetrics(getDailyMetricsVars).then((response) => {
  const data = response.data;
  console.log(data.dailyMetrics);
});
```

### Using `GetDailyMetrics`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getDailyMetricsRef, GetDailyMetricsVariables } from '@bragasaude/dataconnect';

// The `GetDailyMetrics` query requires an argument of type `GetDailyMetricsVariables`:
const getDailyMetricsVars: GetDailyMetricsVariables = {
  userId: ..., 
};

// Call the `getDailyMetricsRef()` function to get a reference to the query.
const ref = getDailyMetricsRef(getDailyMetricsVars);
// Variables can be defined inline as well.
const ref = getDailyMetricsRef({ userId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getDailyMetricsRef(dataConnect, getDailyMetricsVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.dailyMetrics);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.dailyMetrics);
});
```

## GetMyLeagueRanking
You can execute the `GetMyLeagueRanking` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getMyLeagueRanking(vars: GetMyLeagueRankingVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyLeagueRankingData, GetMyLeagueRankingVariables>;

interface GetMyLeagueRankingRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetMyLeagueRankingVariables): QueryRef<GetMyLeagueRankingData, GetMyLeagueRankingVariables>;
}
export const getMyLeagueRankingRef: GetMyLeagueRankingRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyLeagueRanking(dc: DataConnect, vars: GetMyLeagueRankingVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyLeagueRankingData, GetMyLeagueRankingVariables>;

interface GetMyLeagueRankingRef {
  ...
  (dc: DataConnect, vars: GetMyLeagueRankingVariables): QueryRef<GetMyLeagueRankingData, GetMyLeagueRankingVariables>;
}
export const getMyLeagueRankingRef: GetMyLeagueRankingRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyLeagueRankingRef:
```typescript
const name = getMyLeagueRankingRef.operationName;
console.log(name);
```

### Variables
The `GetMyLeagueRanking` query requires an argument of type `GetMyLeagueRankingVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetMyLeagueRankingVariables {
  level: number;
  cycleId: UUIDString;
}
```
### Return Type
Recall that executing the `GetMyLeagueRanking` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyLeagueRankingData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyLeagueRankingData {
  leagueMemberships: ({
    id: UUIDString;
    xpEarned: number;
    rankAtClose?: number | null;
    outcome?: string | null;
    user: {
      id: string;
      fullName: string;
      currentLevel?: number | null;
      currentStreak?: number | null;
    } & Profile_Key;
    leagueCycle: {
      id: UUIDString;
      level: number;
      weekStartDate: DateString;
      weekEndDate: DateString;
      status: string;
    } & LeagueCycle_Key;
  } & LeagueMembership_Key)[];
}
```
### Using `GetMyLeagueRanking`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyLeagueRanking, GetMyLeagueRankingVariables } from '@bragasaude/dataconnect';

// The `GetMyLeagueRanking` query requires an argument of type `GetMyLeagueRankingVariables`:
const getMyLeagueRankingVars: GetMyLeagueRankingVariables = {
  level: ..., 
  cycleId: ..., 
};

// Call the `getMyLeagueRanking()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyLeagueRanking(getMyLeagueRankingVars);
// Variables can be defined inline as well.
const { data } = await getMyLeagueRanking({ level: ..., cycleId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyLeagueRanking(dataConnect, getMyLeagueRankingVars);

console.log(data.leagueMemberships);

// Or, you can use the `Promise` API.
getMyLeagueRanking(getMyLeagueRankingVars).then((response) => {
  const data = response.data;
  console.log(data.leagueMemberships);
});
```

### Using `GetMyLeagueRanking`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyLeagueRankingRef, GetMyLeagueRankingVariables } from '@bragasaude/dataconnect';

// The `GetMyLeagueRanking` query requires an argument of type `GetMyLeagueRankingVariables`:
const getMyLeagueRankingVars: GetMyLeagueRankingVariables = {
  level: ..., 
  cycleId: ..., 
};

// Call the `getMyLeagueRankingRef()` function to get a reference to the query.
const ref = getMyLeagueRankingRef(getMyLeagueRankingVars);
// Variables can be defined inline as well.
const ref = getMyLeagueRankingRef({ level: ..., cycleId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyLeagueRankingRef(dataConnect, getMyLeagueRankingVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.leagueMemberships);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.leagueMemberships);
});
```

## GetMyLeagueMembership
You can execute the `GetMyLeagueMembership` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getMyLeagueMembership(vars: GetMyLeagueMembershipVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyLeagueMembershipData, GetMyLeagueMembershipVariables>;

interface GetMyLeagueMembershipRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetMyLeagueMembershipVariables): QueryRef<GetMyLeagueMembershipData, GetMyLeagueMembershipVariables>;
}
export const getMyLeagueMembershipRef: GetMyLeagueMembershipRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyLeagueMembership(dc: DataConnect, vars: GetMyLeagueMembershipVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyLeagueMembershipData, GetMyLeagueMembershipVariables>;

interface GetMyLeagueMembershipRef {
  ...
  (dc: DataConnect, vars: GetMyLeagueMembershipVariables): QueryRef<GetMyLeagueMembershipData, GetMyLeagueMembershipVariables>;
}
export const getMyLeagueMembershipRef: GetMyLeagueMembershipRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyLeagueMembershipRef:
```typescript
const name = getMyLeagueMembershipRef.operationName;
console.log(name);
```

### Variables
The `GetMyLeagueMembership` query requires an argument of type `GetMyLeagueMembershipVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetMyLeagueMembershipVariables {
  userId: string;
  cycleId: UUIDString;
}
```
### Return Type
Recall that executing the `GetMyLeagueMembership` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyLeagueMembershipData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyLeagueMembershipData {
  leagueMemberships: ({
    id: UUIDString;
    xpEarned: number;
    rankAtClose?: number | null;
    outcome?: string | null;
    leagueCycle: {
      id: UUIDString;
      level: number;
      weekStartDate: DateString;
      weekEndDate: DateString;
      status: string;
    } & LeagueCycle_Key;
  } & LeagueMembership_Key)[];
}
```
### Using `GetMyLeagueMembership`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyLeagueMembership, GetMyLeagueMembershipVariables } from '@bragasaude/dataconnect';

// The `GetMyLeagueMembership` query requires an argument of type `GetMyLeagueMembershipVariables`:
const getMyLeagueMembershipVars: GetMyLeagueMembershipVariables = {
  userId: ..., 
  cycleId: ..., 
};

// Call the `getMyLeagueMembership()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyLeagueMembership(getMyLeagueMembershipVars);
// Variables can be defined inline as well.
const { data } = await getMyLeagueMembership({ userId: ..., cycleId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyLeagueMembership(dataConnect, getMyLeagueMembershipVars);

console.log(data.leagueMemberships);

// Or, you can use the `Promise` API.
getMyLeagueMembership(getMyLeagueMembershipVars).then((response) => {
  const data = response.data;
  console.log(data.leagueMemberships);
});
```

### Using `GetMyLeagueMembership`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyLeagueMembershipRef, GetMyLeagueMembershipVariables } from '@bragasaude/dataconnect';

// The `GetMyLeagueMembership` query requires an argument of type `GetMyLeagueMembershipVariables`:
const getMyLeagueMembershipVars: GetMyLeagueMembershipVariables = {
  userId: ..., 
  cycleId: ..., 
};

// Call the `getMyLeagueMembershipRef()` function to get a reference to the query.
const ref = getMyLeagueMembershipRef(getMyLeagueMembershipVars);
// Variables can be defined inline as well.
const ref = getMyLeagueMembershipRef({ userId: ..., cycleId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyLeagueMembershipRef(dataConnect, getMyLeagueMembershipVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.leagueMemberships);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.leagueMemberships);
});
```

## GetActiveLeagueCycle
You can execute the `GetActiveLeagueCycle` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getActiveLeagueCycle(vars: GetActiveLeagueCycleVariables, options?: ExecuteQueryOptions): QueryPromise<GetActiveLeagueCycleData, GetActiveLeagueCycleVariables>;

interface GetActiveLeagueCycleRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetActiveLeagueCycleVariables): QueryRef<GetActiveLeagueCycleData, GetActiveLeagueCycleVariables>;
}
export const getActiveLeagueCycleRef: GetActiveLeagueCycleRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getActiveLeagueCycle(dc: DataConnect, vars: GetActiveLeagueCycleVariables, options?: ExecuteQueryOptions): QueryPromise<GetActiveLeagueCycleData, GetActiveLeagueCycleVariables>;

interface GetActiveLeagueCycleRef {
  ...
  (dc: DataConnect, vars: GetActiveLeagueCycleVariables): QueryRef<GetActiveLeagueCycleData, GetActiveLeagueCycleVariables>;
}
export const getActiveLeagueCycleRef: GetActiveLeagueCycleRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getActiveLeagueCycleRef:
```typescript
const name = getActiveLeagueCycleRef.operationName;
console.log(name);
```

### Variables
The `GetActiveLeagueCycle` query requires an argument of type `GetActiveLeagueCycleVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetActiveLeagueCycleVariables {
  level: number;
}
```
### Return Type
Recall that executing the `GetActiveLeagueCycle` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetActiveLeagueCycleData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetActiveLeagueCycleData {
  leagueCycles: ({
    id: UUIDString;
    level: number;
    weekStartDate: DateString;
    weekEndDate: DateString;
    status: string;
  } & LeagueCycle_Key)[];
}
```
### Using `GetActiveLeagueCycle`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getActiveLeagueCycle, GetActiveLeagueCycleVariables } from '@bragasaude/dataconnect';

// The `GetActiveLeagueCycle` query requires an argument of type `GetActiveLeagueCycleVariables`:
const getActiveLeagueCycleVars: GetActiveLeagueCycleVariables = {
  level: ..., 
};

// Call the `getActiveLeagueCycle()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getActiveLeagueCycle(getActiveLeagueCycleVars);
// Variables can be defined inline as well.
const { data } = await getActiveLeagueCycle({ level: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getActiveLeagueCycle(dataConnect, getActiveLeagueCycleVars);

console.log(data.leagueCycles);

// Or, you can use the `Promise` API.
getActiveLeagueCycle(getActiveLeagueCycleVars).then((response) => {
  const data = response.data;
  console.log(data.leagueCycles);
});
```

### Using `GetActiveLeagueCycle`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getActiveLeagueCycleRef, GetActiveLeagueCycleVariables } from '@bragasaude/dataconnect';

// The `GetActiveLeagueCycle` query requires an argument of type `GetActiveLeagueCycleVariables`:
const getActiveLeagueCycleVars: GetActiveLeagueCycleVariables = {
  level: ..., 
};

// Call the `getActiveLeagueCycleRef()` function to get a reference to the query.
const ref = getActiveLeagueCycleRef(getActiveLeagueCycleVars);
// Variables can be defined inline as well.
const ref = getActiveLeagueCycleRef({ level: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getActiveLeagueCycleRef(dataConnect, getActiveLeagueCycleVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.leagueCycles);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.leagueCycles);
});
```

## GetActiveLeagueCycles
You can execute the `GetActiveLeagueCycles` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getActiveLeagueCycles(options?: ExecuteQueryOptions): QueryPromise<GetActiveLeagueCyclesData, undefined>;

interface GetActiveLeagueCyclesRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetActiveLeagueCyclesData, undefined>;
}
export const getActiveLeagueCyclesRef: GetActiveLeagueCyclesRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getActiveLeagueCycles(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetActiveLeagueCyclesData, undefined>;

interface GetActiveLeagueCyclesRef {
  ...
  (dc: DataConnect): QueryRef<GetActiveLeagueCyclesData, undefined>;
}
export const getActiveLeagueCyclesRef: GetActiveLeagueCyclesRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getActiveLeagueCyclesRef:
```typescript
const name = getActiveLeagueCyclesRef.operationName;
console.log(name);
```

### Variables
The `GetActiveLeagueCycles` query has no variables.
### Return Type
Recall that executing the `GetActiveLeagueCycles` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetActiveLeagueCyclesData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetActiveLeagueCyclesData {
  leagueCycles: ({
    id: UUIDString;
    level: number;
    weekStartDate: DateString;
    weekEndDate: DateString;
    status: string;
  } & LeagueCycle_Key)[];
}
```
### Using `GetActiveLeagueCycles`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getActiveLeagueCycles } from '@bragasaude/dataconnect';


// Call the `getActiveLeagueCycles()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getActiveLeagueCycles();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getActiveLeagueCycles(dataConnect);

console.log(data.leagueCycles);

// Or, you can use the `Promise` API.
getActiveLeagueCycles().then((response) => {
  const data = response.data;
  console.log(data.leagueCycles);
});
```

### Using `GetActiveLeagueCycles`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getActiveLeagueCyclesRef } from '@bragasaude/dataconnect';


// Call the `getActiveLeagueCyclesRef()` function to get a reference to the query.
const ref = getActiveLeagueCyclesRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getActiveLeagueCyclesRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.leagueCycles);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.leagueCycles);
});
```

## GetActiveCyclesGroupedByLevel
You can execute the `GetActiveCyclesGroupedByLevel` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getActiveCyclesGroupedByLevel(options?: ExecuteQueryOptions): QueryPromise<GetActiveCyclesGroupedByLevelData, undefined>;

interface GetActiveCyclesGroupedByLevelRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetActiveCyclesGroupedByLevelData, undefined>;
}
export const getActiveCyclesGroupedByLevelRef: GetActiveCyclesGroupedByLevelRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getActiveCyclesGroupedByLevel(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetActiveCyclesGroupedByLevelData, undefined>;

interface GetActiveCyclesGroupedByLevelRef {
  ...
  (dc: DataConnect): QueryRef<GetActiveCyclesGroupedByLevelData, undefined>;
}
export const getActiveCyclesGroupedByLevelRef: GetActiveCyclesGroupedByLevelRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getActiveCyclesGroupedByLevelRef:
```typescript
const name = getActiveCyclesGroupedByLevelRef.operationName;
console.log(name);
```

### Variables
The `GetActiveCyclesGroupedByLevel` query has no variables.
### Return Type
Recall that executing the `GetActiveCyclesGroupedByLevel` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetActiveCyclesGroupedByLevelData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetActiveCyclesGroupedByLevelData {
  entries: ({
    cycleId: UUIDString;
    level: number;
  })[];
}
```
### Using `GetActiveCyclesGroupedByLevel`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getActiveCyclesGroupedByLevel } from '@bragasaude/dataconnect';


// Call the `getActiveCyclesGroupedByLevel()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getActiveCyclesGroupedByLevel();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getActiveCyclesGroupedByLevel(dataConnect);

console.log(data.entries);

// Or, you can use the `Promise` API.
getActiveCyclesGroupedByLevel().then((response) => {
  const data = response.data;
  console.log(data.entries);
});
```

### Using `GetActiveCyclesGroupedByLevel`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getActiveCyclesGroupedByLevelRef } from '@bragasaude/dataconnect';


// Call the `getActiveCyclesGroupedByLevelRef()` function to get a reference to the query.
const ref = getActiveCyclesGroupedByLevelRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getActiveCyclesGroupedByLevelRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.entries);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.entries);
});
```

## GetRankedMemberships
You can execute the `GetRankedMemberships` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getRankedMemberships(vars: GetRankedMembershipsVariables, options?: ExecuteQueryOptions): QueryPromise<GetRankedMembershipsData, GetRankedMembershipsVariables>;

interface GetRankedMembershipsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetRankedMembershipsVariables): QueryRef<GetRankedMembershipsData, GetRankedMembershipsVariables>;
}
export const getRankedMembershipsRef: GetRankedMembershipsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getRankedMemberships(dc: DataConnect, vars: GetRankedMembershipsVariables, options?: ExecuteQueryOptions): QueryPromise<GetRankedMembershipsData, GetRankedMembershipsVariables>;

interface GetRankedMembershipsRef {
  ...
  (dc: DataConnect, vars: GetRankedMembershipsVariables): QueryRef<GetRankedMembershipsData, GetRankedMembershipsVariables>;
}
export const getRankedMembershipsRef: GetRankedMembershipsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getRankedMembershipsRef:
```typescript
const name = getRankedMembershipsRef.operationName;
console.log(name);
```

### Variables
The `GetRankedMemberships` query requires an argument of type `GetRankedMembershipsVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetRankedMembershipsVariables {
  cycleId: UUIDString;
  level: number;
}
```
### Return Type
Recall that executing the `GetRankedMemberships` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetRankedMembershipsData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetRankedMembershipsData {
  memberships: ({
    id: UUIDString;
    xpEarned: number;
    rankAtClose?: number | null;
    outcome?: string | null;
    user: {
      id: string;
      currentLevel?: number | null;
      totalXp?: number | null;
    } & Profile_Key;
  } & LeagueMembership_Key)[];
}
```
### Using `GetRankedMemberships`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getRankedMemberships, GetRankedMembershipsVariables } from '@bragasaude/dataconnect';

// The `GetRankedMemberships` query requires an argument of type `GetRankedMembershipsVariables`:
const getRankedMembershipsVars: GetRankedMembershipsVariables = {
  cycleId: ..., 
  level: ..., 
};

// Call the `getRankedMemberships()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getRankedMemberships(getRankedMembershipsVars);
// Variables can be defined inline as well.
const { data } = await getRankedMemberships({ cycleId: ..., level: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getRankedMemberships(dataConnect, getRankedMembershipsVars);

console.log(data.memberships);

// Or, you can use the `Promise` API.
getRankedMemberships(getRankedMembershipsVars).then((response) => {
  const data = response.data;
  console.log(data.memberships);
});
```

### Using `GetRankedMemberships`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getRankedMembershipsRef, GetRankedMembershipsVariables } from '@bragasaude/dataconnect';

// The `GetRankedMemberships` query requires an argument of type `GetRankedMembershipsVariables`:
const getRankedMembershipsVars: GetRankedMembershipsVariables = {
  cycleId: ..., 
  level: ..., 
};

// Call the `getRankedMembershipsRef()` function to get a reference to the query.
const ref = getRankedMembershipsRef(getRankedMembershipsVars);
// Variables can be defined inline as well.
const ref = getRankedMembershipsRef({ cycleId: ..., level: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getRankedMembershipsRef(dataConnect, getRankedMembershipsVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.memberships);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.memberships);
});
```

## GetLeagueMembershipsByCycle
You can execute the `GetLeagueMembershipsByCycle` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getLeagueMembershipsByCycle(vars: GetLeagueMembershipsByCycleVariables, options?: ExecuteQueryOptions): QueryPromise<GetLeagueMembershipsByCycleData, GetLeagueMembershipsByCycleVariables>;

interface GetLeagueMembershipsByCycleRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetLeagueMembershipsByCycleVariables): QueryRef<GetLeagueMembershipsByCycleData, GetLeagueMembershipsByCycleVariables>;
}
export const getLeagueMembershipsByCycleRef: GetLeagueMembershipsByCycleRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getLeagueMembershipsByCycle(dc: DataConnect, vars: GetLeagueMembershipsByCycleVariables, options?: ExecuteQueryOptions): QueryPromise<GetLeagueMembershipsByCycleData, GetLeagueMembershipsByCycleVariables>;

interface GetLeagueMembershipsByCycleRef {
  ...
  (dc: DataConnect, vars: GetLeagueMembershipsByCycleVariables): QueryRef<GetLeagueMembershipsByCycleData, GetLeagueMembershipsByCycleVariables>;
}
export const getLeagueMembershipsByCycleRef: GetLeagueMembershipsByCycleRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getLeagueMembershipsByCycleRef:
```typescript
const name = getLeagueMembershipsByCycleRef.operationName;
console.log(name);
```

### Variables
The `GetLeagueMembershipsByCycle` query requires an argument of type `GetLeagueMembershipsByCycleVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetLeagueMembershipsByCycleVariables {
  cycleId: UUIDString;
  level: number;
}
```
### Return Type
Recall that executing the `GetLeagueMembershipsByCycle` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetLeagueMembershipsByCycleData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetLeagueMembershipsByCycleData {
  memberships: ({
    id: UUIDString;
    xpEarned: number;
    user: {
      id: string;
      currentLevel?: number | null;
      totalXp?: number | null;
    } & Profile_Key;
  } & LeagueMembership_Key)[];
}
```
### Using `GetLeagueMembershipsByCycle`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getLeagueMembershipsByCycle, GetLeagueMembershipsByCycleVariables } from '@bragasaude/dataconnect';

// The `GetLeagueMembershipsByCycle` query requires an argument of type `GetLeagueMembershipsByCycleVariables`:
const getLeagueMembershipsByCycleVars: GetLeagueMembershipsByCycleVariables = {
  cycleId: ..., 
  level: ..., 
};

// Call the `getLeagueMembershipsByCycle()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getLeagueMembershipsByCycle(getLeagueMembershipsByCycleVars);
// Variables can be defined inline as well.
const { data } = await getLeagueMembershipsByCycle({ cycleId: ..., level: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getLeagueMembershipsByCycle(dataConnect, getLeagueMembershipsByCycleVars);

console.log(data.memberships);

// Or, you can use the `Promise` API.
getLeagueMembershipsByCycle(getLeagueMembershipsByCycleVars).then((response) => {
  const data = response.data;
  console.log(data.memberships);
});
```

### Using `GetLeagueMembershipsByCycle`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getLeagueMembershipsByCycleRef, GetLeagueMembershipsByCycleVariables } from '@bragasaude/dataconnect';

// The `GetLeagueMembershipsByCycle` query requires an argument of type `GetLeagueMembershipsByCycleVariables`:
const getLeagueMembershipsByCycleVars: GetLeagueMembershipsByCycleVariables = {
  cycleId: ..., 
  level: ..., 
};

// Call the `getLeagueMembershipsByCycleRef()` function to get a reference to the query.
const ref = getLeagueMembershipsByCycleRef(getLeagueMembershipsByCycleVars);
// Variables can be defined inline as well.
const ref = getLeagueMembershipsByCycleRef({ cycleId: ..., level: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getLeagueMembershipsByCycleRef(dataConnect, getLeagueMembershipsByCycleVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.memberships);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.memberships);
});
```

## GetGlobalFeed
You can execute the `GetGlobalFeed` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getGlobalFeed(vars: GetGlobalFeedVariables, options?: ExecuteQueryOptions): QueryPromise<GetGlobalFeedData, GetGlobalFeedVariables>;

interface GetGlobalFeedRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetGlobalFeedVariables): QueryRef<GetGlobalFeedData, GetGlobalFeedVariables>;
}
export const getGlobalFeedRef: GetGlobalFeedRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getGlobalFeed(dc: DataConnect, vars: GetGlobalFeedVariables, options?: ExecuteQueryOptions): QueryPromise<GetGlobalFeedData, GetGlobalFeedVariables>;

interface GetGlobalFeedRef {
  ...
  (dc: DataConnect, vars: GetGlobalFeedVariables): QueryRef<GetGlobalFeedData, GetGlobalFeedVariables>;
}
export const getGlobalFeedRef: GetGlobalFeedRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getGlobalFeedRef:
```typescript
const name = getGlobalFeedRef.operationName;
console.log(name);
```

### Variables
The `GetGlobalFeed` query requires an argument of type `GetGlobalFeedVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetGlobalFeedVariables {
  limit: number;
  offset: number;
}
```
### Return Type
Recall that executing the `GetGlobalFeed` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetGlobalFeedData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetGlobalFeedData {
  socialPosts: ({
    id: UUIDString;
    postType: string;
    title: string;
    description?: string | null;
    createdAt: TimestampString;
    isVisible: boolean;
    user: {
      id: string;
      fullName: string;
      currentLevel?: number | null;
    } & Profile_Key;
    relatedMilestone?: {
      id: UUIDString;
      badgeType: string;
    } & Milestone_Key;
  } & SocialPost_Key)[];
}
```
### Using `GetGlobalFeed`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getGlobalFeed, GetGlobalFeedVariables } from '@bragasaude/dataconnect';

// The `GetGlobalFeed` query requires an argument of type `GetGlobalFeedVariables`:
const getGlobalFeedVars: GetGlobalFeedVariables = {
  limit: ..., 
  offset: ..., 
};

// Call the `getGlobalFeed()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getGlobalFeed(getGlobalFeedVars);
// Variables can be defined inline as well.
const { data } = await getGlobalFeed({ limit: ..., offset: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getGlobalFeed(dataConnect, getGlobalFeedVars);

console.log(data.socialPosts);

// Or, you can use the `Promise` API.
getGlobalFeed(getGlobalFeedVars).then((response) => {
  const data = response.data;
  console.log(data.socialPosts);
});
```

### Using `GetGlobalFeed`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getGlobalFeedRef, GetGlobalFeedVariables } from '@bragasaude/dataconnect';

// The `GetGlobalFeed` query requires an argument of type `GetGlobalFeedVariables`:
const getGlobalFeedVars: GetGlobalFeedVariables = {
  limit: ..., 
  offset: ..., 
};

// Call the `getGlobalFeedRef()` function to get a reference to the query.
const ref = getGlobalFeedRef(getGlobalFeedVars);
// Variables can be defined inline as well.
const ref = getGlobalFeedRef({ limit: ..., offset: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getGlobalFeedRef(dataConnect, getGlobalFeedVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.socialPosts);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.socialPosts);
});
```

## GetPostReactions
You can execute the `GetPostReactions` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getPostReactions(vars: GetPostReactionsVariables, options?: ExecuteQueryOptions): QueryPromise<GetPostReactionsData, GetPostReactionsVariables>;

interface GetPostReactionsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetPostReactionsVariables): QueryRef<GetPostReactionsData, GetPostReactionsVariables>;
}
export const getPostReactionsRef: GetPostReactionsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getPostReactions(dc: DataConnect, vars: GetPostReactionsVariables, options?: ExecuteQueryOptions): QueryPromise<GetPostReactionsData, GetPostReactionsVariables>;

interface GetPostReactionsRef {
  ...
  (dc: DataConnect, vars: GetPostReactionsVariables): QueryRef<GetPostReactionsData, GetPostReactionsVariables>;
}
export const getPostReactionsRef: GetPostReactionsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getPostReactionsRef:
```typescript
const name = getPostReactionsRef.operationName;
console.log(name);
```

### Variables
The `GetPostReactions` query requires an argument of type `GetPostReactionsVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetPostReactionsVariables {
  postId: UUIDString;
}
```
### Return Type
Recall that executing the `GetPostReactions` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetPostReactionsData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetPostReactionsData {
  postReactions: ({
    id: UUIDString;
    reactionType: string;
    createdAt: TimestampString;
    user: {
      id: string;
      fullName: string;
    } & Profile_Key;
  } & PostReaction_Key)[];
}
```
### Using `GetPostReactions`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getPostReactions, GetPostReactionsVariables } from '@bragasaude/dataconnect';

// The `GetPostReactions` query requires an argument of type `GetPostReactionsVariables`:
const getPostReactionsVars: GetPostReactionsVariables = {
  postId: ..., 
};

// Call the `getPostReactions()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getPostReactions(getPostReactionsVars);
// Variables can be defined inline as well.
const { data } = await getPostReactions({ postId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getPostReactions(dataConnect, getPostReactionsVars);

console.log(data.postReactions);

// Or, you can use the `Promise` API.
getPostReactions(getPostReactionsVars).then((response) => {
  const data = response.data;
  console.log(data.postReactions);
});
```

### Using `GetPostReactions`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getPostReactionsRef, GetPostReactionsVariables } from '@bragasaude/dataconnect';

// The `GetPostReactions` query requires an argument of type `GetPostReactionsVariables`:
const getPostReactionsVars: GetPostReactionsVariables = {
  postId: ..., 
};

// Call the `getPostReactionsRef()` function to get a reference to the query.
const ref = getPostReactionsRef(getPostReactionsVars);
// Variables can be defined inline as well.
const ref = getPostReactionsRef({ postId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getPostReactionsRef(dataConnect, getPostReactionsVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.postReactions);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.postReactions);
});
```

## GetFamilyBindingsForPatient
You can execute the `GetFamilyBindingsForPatient` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getFamilyBindingsForPatient(vars: GetFamilyBindingsForPatientVariables, options?: ExecuteQueryOptions): QueryPromise<GetFamilyBindingsForPatientData, GetFamilyBindingsForPatientVariables>;

interface GetFamilyBindingsForPatientRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetFamilyBindingsForPatientVariables): QueryRef<GetFamilyBindingsForPatientData, GetFamilyBindingsForPatientVariables>;
}
export const getFamilyBindingsForPatientRef: GetFamilyBindingsForPatientRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getFamilyBindingsForPatient(dc: DataConnect, vars: GetFamilyBindingsForPatientVariables, options?: ExecuteQueryOptions): QueryPromise<GetFamilyBindingsForPatientData, GetFamilyBindingsForPatientVariables>;

interface GetFamilyBindingsForPatientRef {
  ...
  (dc: DataConnect, vars: GetFamilyBindingsForPatientVariables): QueryRef<GetFamilyBindingsForPatientData, GetFamilyBindingsForPatientVariables>;
}
export const getFamilyBindingsForPatientRef: GetFamilyBindingsForPatientRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getFamilyBindingsForPatientRef:
```typescript
const name = getFamilyBindingsForPatientRef.operationName;
console.log(name);
```

### Variables
The `GetFamilyBindingsForPatient` query requires an argument of type `GetFamilyBindingsForPatientVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetFamilyBindingsForPatientVariables {
  patientId: string;
}
```
### Return Type
Recall that executing the `GetFamilyBindingsForPatient` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetFamilyBindingsForPatientData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetFamilyBindingsForPatientData {
  familyBindings: ({
    id: UUIDString;
    connectionCode: string;
    caregiverName: string;
    caregiverRelation: string;
    status: string;
    createdAt: TimestampString;
    expiresAt: TimestampString;
    patient: {
      id: string;
    } & Profile_Key;
    caregiver?: {
      id: string;
      fullName: string;
    } & Profile_Key;
  } & FamilyBinding_Key)[];
}
```
### Using `GetFamilyBindingsForPatient`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getFamilyBindingsForPatient, GetFamilyBindingsForPatientVariables } from '@bragasaude/dataconnect';

// The `GetFamilyBindingsForPatient` query requires an argument of type `GetFamilyBindingsForPatientVariables`:
const getFamilyBindingsForPatientVars: GetFamilyBindingsForPatientVariables = {
  patientId: ..., 
};

// Call the `getFamilyBindingsForPatient()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getFamilyBindingsForPatient(getFamilyBindingsForPatientVars);
// Variables can be defined inline as well.
const { data } = await getFamilyBindingsForPatient({ patientId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getFamilyBindingsForPatient(dataConnect, getFamilyBindingsForPatientVars);

console.log(data.familyBindings);

// Or, you can use the `Promise` API.
getFamilyBindingsForPatient(getFamilyBindingsForPatientVars).then((response) => {
  const data = response.data;
  console.log(data.familyBindings);
});
```

### Using `GetFamilyBindingsForPatient`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getFamilyBindingsForPatientRef, GetFamilyBindingsForPatientVariables } from '@bragasaude/dataconnect';

// The `GetFamilyBindingsForPatient` query requires an argument of type `GetFamilyBindingsForPatientVariables`:
const getFamilyBindingsForPatientVars: GetFamilyBindingsForPatientVariables = {
  patientId: ..., 
};

// Call the `getFamilyBindingsForPatientRef()` function to get a reference to the query.
const ref = getFamilyBindingsForPatientRef(getFamilyBindingsForPatientVars);
// Variables can be defined inline as well.
const ref = getFamilyBindingsForPatientRef({ patientId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getFamilyBindingsForPatientRef(dataConnect, getFamilyBindingsForPatientVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.familyBindings);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.familyBindings);
});
```

## GetFamilyBindingsForCaregiver
You can execute the `GetFamilyBindingsForCaregiver` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getFamilyBindingsForCaregiver(vars: GetFamilyBindingsForCaregiverVariables, options?: ExecuteQueryOptions): QueryPromise<GetFamilyBindingsForCaregiverData, GetFamilyBindingsForCaregiverVariables>;

interface GetFamilyBindingsForCaregiverRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetFamilyBindingsForCaregiverVariables): QueryRef<GetFamilyBindingsForCaregiverData, GetFamilyBindingsForCaregiverVariables>;
}
export const getFamilyBindingsForCaregiverRef: GetFamilyBindingsForCaregiverRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getFamilyBindingsForCaregiver(dc: DataConnect, vars: GetFamilyBindingsForCaregiverVariables, options?: ExecuteQueryOptions): QueryPromise<GetFamilyBindingsForCaregiverData, GetFamilyBindingsForCaregiverVariables>;

interface GetFamilyBindingsForCaregiverRef {
  ...
  (dc: DataConnect, vars: GetFamilyBindingsForCaregiverVariables): QueryRef<GetFamilyBindingsForCaregiverData, GetFamilyBindingsForCaregiverVariables>;
}
export const getFamilyBindingsForCaregiverRef: GetFamilyBindingsForCaregiverRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getFamilyBindingsForCaregiverRef:
```typescript
const name = getFamilyBindingsForCaregiverRef.operationName;
console.log(name);
```

### Variables
The `GetFamilyBindingsForCaregiver` query requires an argument of type `GetFamilyBindingsForCaregiverVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetFamilyBindingsForCaregiverVariables {
  caregiverId: string;
}
```
### Return Type
Recall that executing the `GetFamilyBindingsForCaregiver` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetFamilyBindingsForCaregiverData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetFamilyBindingsForCaregiverData {
  familyBindings: ({
    id: UUIDString;
    connectionCode: string;
    caregiverName: string;
    caregiverRelation: string;
    status: string;
    createdAt: TimestampString;
    expiresAt: TimestampString;
    patient: {
      id: string;
      fullName: string;
    } & Profile_Key;
    caregiver?: {
      id: string;
    } & Profile_Key;
  } & FamilyBinding_Key)[];
}
```
### Using `GetFamilyBindingsForCaregiver`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getFamilyBindingsForCaregiver, GetFamilyBindingsForCaregiverVariables } from '@bragasaude/dataconnect';

// The `GetFamilyBindingsForCaregiver` query requires an argument of type `GetFamilyBindingsForCaregiverVariables`:
const getFamilyBindingsForCaregiverVars: GetFamilyBindingsForCaregiverVariables = {
  caregiverId: ..., 
};

// Call the `getFamilyBindingsForCaregiver()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getFamilyBindingsForCaregiver(getFamilyBindingsForCaregiverVars);
// Variables can be defined inline as well.
const { data } = await getFamilyBindingsForCaregiver({ caregiverId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getFamilyBindingsForCaregiver(dataConnect, getFamilyBindingsForCaregiverVars);

console.log(data.familyBindings);

// Or, you can use the `Promise` API.
getFamilyBindingsForCaregiver(getFamilyBindingsForCaregiverVars).then((response) => {
  const data = response.data;
  console.log(data.familyBindings);
});
```

### Using `GetFamilyBindingsForCaregiver`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getFamilyBindingsForCaregiverRef, GetFamilyBindingsForCaregiverVariables } from '@bragasaude/dataconnect';

// The `GetFamilyBindingsForCaregiver` query requires an argument of type `GetFamilyBindingsForCaregiverVariables`:
const getFamilyBindingsForCaregiverVars: GetFamilyBindingsForCaregiverVariables = {
  caregiverId: ..., 
};

// Call the `getFamilyBindingsForCaregiverRef()` function to get a reference to the query.
const ref = getFamilyBindingsForCaregiverRef(getFamilyBindingsForCaregiverVars);
// Variables can be defined inline as well.
const ref = getFamilyBindingsForCaregiverRef({ caregiverId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getFamilyBindingsForCaregiverRef(dataConnect, getFamilyBindingsForCaregiverVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.familyBindings);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.familyBindings);
});
```

## FindFamilyBindingByCode
You can execute the `FindFamilyBindingByCode` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
findFamilyBindingByCode(vars: FindFamilyBindingByCodeVariables, options?: ExecuteQueryOptions): QueryPromise<FindFamilyBindingByCodeData, FindFamilyBindingByCodeVariables>;

interface FindFamilyBindingByCodeRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: FindFamilyBindingByCodeVariables): QueryRef<FindFamilyBindingByCodeData, FindFamilyBindingByCodeVariables>;
}
export const findFamilyBindingByCodeRef: FindFamilyBindingByCodeRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
findFamilyBindingByCode(dc: DataConnect, vars: FindFamilyBindingByCodeVariables, options?: ExecuteQueryOptions): QueryPromise<FindFamilyBindingByCodeData, FindFamilyBindingByCodeVariables>;

interface FindFamilyBindingByCodeRef {
  ...
  (dc: DataConnect, vars: FindFamilyBindingByCodeVariables): QueryRef<FindFamilyBindingByCodeData, FindFamilyBindingByCodeVariables>;
}
export const findFamilyBindingByCodeRef: FindFamilyBindingByCodeRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the findFamilyBindingByCodeRef:
```typescript
const name = findFamilyBindingByCodeRef.operationName;
console.log(name);
```

### Variables
The `FindFamilyBindingByCode` query requires an argument of type `FindFamilyBindingByCodeVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface FindFamilyBindingByCodeVariables {
  code: string;
}
```
### Return Type
Recall that executing the `FindFamilyBindingByCode` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `FindFamilyBindingByCodeData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface FindFamilyBindingByCodeData {
  familyBindings: ({
    id: UUIDString;
    connectionCode: string;
    status: string;
    createdAt: TimestampString;
    expiresAt: TimestampString;
    patient: {
      id: string;
      fullName: string;
    } & Profile_Key;
    caregiver?: {
      id: string;
    } & Profile_Key;
  } & FamilyBinding_Key)[];
}
```
### Using `FindFamilyBindingByCode`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, findFamilyBindingByCode, FindFamilyBindingByCodeVariables } from '@bragasaude/dataconnect';

// The `FindFamilyBindingByCode` query requires an argument of type `FindFamilyBindingByCodeVariables`:
const findFamilyBindingByCodeVars: FindFamilyBindingByCodeVariables = {
  code: ..., 
};

// Call the `findFamilyBindingByCode()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await findFamilyBindingByCode(findFamilyBindingByCodeVars);
// Variables can be defined inline as well.
const { data } = await findFamilyBindingByCode({ code: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await findFamilyBindingByCode(dataConnect, findFamilyBindingByCodeVars);

console.log(data.familyBindings);

// Or, you can use the `Promise` API.
findFamilyBindingByCode(findFamilyBindingByCodeVars).then((response) => {
  const data = response.data;
  console.log(data.familyBindings);
});
```

### Using `FindFamilyBindingByCode`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, findFamilyBindingByCodeRef, FindFamilyBindingByCodeVariables } from '@bragasaude/dataconnect';

// The `FindFamilyBindingByCode` query requires an argument of type `FindFamilyBindingByCodeVariables`:
const findFamilyBindingByCodeVars: FindFamilyBindingByCodeVariables = {
  code: ..., 
};

// Call the `findFamilyBindingByCodeRef()` function to get a reference to the query.
const ref = findFamilyBindingByCodeRef(findFamilyBindingByCodeVars);
// Variables can be defined inline as well.
const ref = findFamilyBindingByCodeRef({ code: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = findFamilyBindingByCodeRef(dataConnect, findFamilyBindingByCodeVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.familyBindings);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.familyBindings);
});
```

## GetFamilyMessages
You can execute the `GetFamilyMessages` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getFamilyMessages(vars: GetFamilyMessagesVariables, options?: ExecuteQueryOptions): QueryPromise<GetFamilyMessagesData, GetFamilyMessagesVariables>;

interface GetFamilyMessagesRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetFamilyMessagesVariables): QueryRef<GetFamilyMessagesData, GetFamilyMessagesVariables>;
}
export const getFamilyMessagesRef: GetFamilyMessagesRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getFamilyMessages(dc: DataConnect, vars: GetFamilyMessagesVariables, options?: ExecuteQueryOptions): QueryPromise<GetFamilyMessagesData, GetFamilyMessagesVariables>;

interface GetFamilyMessagesRef {
  ...
  (dc: DataConnect, vars: GetFamilyMessagesVariables): QueryRef<GetFamilyMessagesData, GetFamilyMessagesVariables>;
}
export const getFamilyMessagesRef: GetFamilyMessagesRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getFamilyMessagesRef:
```typescript
const name = getFamilyMessagesRef.operationName;
console.log(name);
```

### Variables
The `GetFamilyMessages` query requires an argument of type `GetFamilyMessagesVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetFamilyMessagesVariables {
  patientId: string;
}
```
### Return Type
Recall that executing the `GetFamilyMessages` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetFamilyMessagesData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetFamilyMessagesData {
  familyMessages: ({
    id: UUIDString;
    sender: {
      id: string;
    } & Profile_Key;
    senderName: string;
    messageText: string;
    iconType: string;
    isRead: boolean;
    sentAt: TimestampString;
  } & FamilyMessage_Key)[];
}
```
### Using `GetFamilyMessages`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getFamilyMessages, GetFamilyMessagesVariables } from '@bragasaude/dataconnect';

// The `GetFamilyMessages` query requires an argument of type `GetFamilyMessagesVariables`:
const getFamilyMessagesVars: GetFamilyMessagesVariables = {
  patientId: ..., 
};

// Call the `getFamilyMessages()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getFamilyMessages(getFamilyMessagesVars);
// Variables can be defined inline as well.
const { data } = await getFamilyMessages({ patientId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getFamilyMessages(dataConnect, getFamilyMessagesVars);

console.log(data.familyMessages);

// Or, you can use the `Promise` API.
getFamilyMessages(getFamilyMessagesVars).then((response) => {
  const data = response.data;
  console.log(data.familyMessages);
});
```

### Using `GetFamilyMessages`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getFamilyMessagesRef, GetFamilyMessagesVariables } from '@bragasaude/dataconnect';

// The `GetFamilyMessages` query requires an argument of type `GetFamilyMessagesVariables`:
const getFamilyMessagesVars: GetFamilyMessagesVariables = {
  patientId: ..., 
};

// Call the `getFamilyMessagesRef()` function to get a reference to the query.
const ref = getFamilyMessagesRef(getFamilyMessagesVars);
// Variables can be defined inline as well.
const ref = getFamilyMessagesRef({ patientId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getFamilyMessagesRef(dataConnect, getFamilyMessagesVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.familyMessages);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.familyMessages);
});
```

## GetPatientVitalSigns
You can execute the `GetPatientVitalSigns` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getPatientVitalSigns(vars: GetPatientVitalSignsVariables, options?: ExecuteQueryOptions): QueryPromise<GetPatientVitalSignsData, GetPatientVitalSignsVariables>;

interface GetPatientVitalSignsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetPatientVitalSignsVariables): QueryRef<GetPatientVitalSignsData, GetPatientVitalSignsVariables>;
}
export const getPatientVitalSignsRef: GetPatientVitalSignsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getPatientVitalSigns(dc: DataConnect, vars: GetPatientVitalSignsVariables, options?: ExecuteQueryOptions): QueryPromise<GetPatientVitalSignsData, GetPatientVitalSignsVariables>;

interface GetPatientVitalSignsRef {
  ...
  (dc: DataConnect, vars: GetPatientVitalSignsVariables): QueryRef<GetPatientVitalSignsData, GetPatientVitalSignsVariables>;
}
export const getPatientVitalSignsRef: GetPatientVitalSignsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getPatientVitalSignsRef:
```typescript
const name = getPatientVitalSignsRef.operationName;
console.log(name);
```

### Variables
The `GetPatientVitalSigns` query requires an argument of type `GetPatientVitalSignsVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetPatientVitalSignsVariables {
  patientId: string;
}
```
### Return Type
Recall that executing the `GetPatientVitalSigns` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetPatientVitalSignsData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetPatientVitalSignsData {
  vitalSigns: ({
    id: UUIDString;
    systolicPressure?: number | null;
    diastolicPressure?: number | null;
    heartRate?: number | null;
    glucoseLevel?: number | null;
    glucoseType?: string | null;
    hydrationMl?: number | null;
    measuredAt: TimestampString;
  } & VitalSign_Key)[];
}
```
### Using `GetPatientVitalSigns`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getPatientVitalSigns, GetPatientVitalSignsVariables } from '@bragasaude/dataconnect';

// The `GetPatientVitalSigns` query requires an argument of type `GetPatientVitalSignsVariables`:
const getPatientVitalSignsVars: GetPatientVitalSignsVariables = {
  patientId: ..., 
};

// Call the `getPatientVitalSigns()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getPatientVitalSigns(getPatientVitalSignsVars);
// Variables can be defined inline as well.
const { data } = await getPatientVitalSigns({ patientId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getPatientVitalSigns(dataConnect, getPatientVitalSignsVars);

console.log(data.vitalSigns);

// Or, you can use the `Promise` API.
getPatientVitalSigns(getPatientVitalSignsVars).then((response) => {
  const data = response.data;
  console.log(data.vitalSigns);
});
```

### Using `GetPatientVitalSigns`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getPatientVitalSignsRef, GetPatientVitalSignsVariables } from '@bragasaude/dataconnect';

// The `GetPatientVitalSigns` query requires an argument of type `GetPatientVitalSignsVariables`:
const getPatientVitalSignsVars: GetPatientVitalSignsVariables = {
  patientId: ..., 
};

// Call the `getPatientVitalSignsRef()` function to get a reference to the query.
const ref = getPatientVitalSignsRef(getPatientVitalSignsVars);
// Variables can be defined inline as well.
const ref = getPatientVitalSignsRef({ patientId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getPatientVitalSignsRef(dataConnect, getPatientVitalSignsVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.vitalSigns);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.vitalSigns);
});
```

## GetPatientProfile
You can execute the `GetPatientProfile` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
getPatientProfile(vars: GetPatientProfileVariables, options?: ExecuteQueryOptions): QueryPromise<GetPatientProfileData, GetPatientProfileVariables>;

interface GetPatientProfileRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetPatientProfileVariables): QueryRef<GetPatientProfileData, GetPatientProfileVariables>;
}
export const getPatientProfileRef: GetPatientProfileRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getPatientProfile(dc: DataConnect, vars: GetPatientProfileVariables, options?: ExecuteQueryOptions): QueryPromise<GetPatientProfileData, GetPatientProfileVariables>;

interface GetPatientProfileRef {
  ...
  (dc: DataConnect, vars: GetPatientProfileVariables): QueryRef<GetPatientProfileData, GetPatientProfileVariables>;
}
export const getPatientProfileRef: GetPatientProfileRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getPatientProfileRef:
```typescript
const name = getPatientProfileRef.operationName;
console.log(name);
```

### Variables
The `GetPatientProfile` query requires an argument of type `GetPatientProfileVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetPatientProfileVariables {
  patientId: string;
}
```
### Return Type
Recall that executing the `GetPatientProfile` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetPatientProfileData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetPatientProfileData {
  profile?: {
    id: string;
    fullName: string;
    hasDiabetes?: boolean | null;
    hasHypertension?: boolean | null;
    hydrationTargetMl?: number | null;
    stepGoal?: number | null;
    weight?: number | null;
    height?: number | null;
  } & Profile_Key;
}
```
### Using `GetPatientProfile`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getPatientProfile, GetPatientProfileVariables } from '@bragasaude/dataconnect';

// The `GetPatientProfile` query requires an argument of type `GetPatientProfileVariables`:
const getPatientProfileVars: GetPatientProfileVariables = {
  patientId: ..., 
};

// Call the `getPatientProfile()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getPatientProfile(getPatientProfileVars);
// Variables can be defined inline as well.
const { data } = await getPatientProfile({ patientId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getPatientProfile(dataConnect, getPatientProfileVars);

console.log(data.profile);

// Or, you can use the `Promise` API.
getPatientProfile(getPatientProfileVars).then((response) => {
  const data = response.data;
  console.log(data.profile);
});
```

### Using `GetPatientProfile`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getPatientProfileRef, GetPatientProfileVariables } from '@bragasaude/dataconnect';

// The `GetPatientProfile` query requires an argument of type `GetPatientProfileVariables`:
const getPatientProfileVars: GetPatientProfileVariables = {
  patientId: ..., 
};

// Call the `getPatientProfileRef()` function to get a reference to the query.
const ref = getPatientProfileRef(getPatientProfileVars);
// Variables can be defined inline as well.
const ref = getPatientProfileRef({ patientId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getPatientProfileRef(dataConnect, getPatientProfileVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.profile);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.profile);
});
```

# Mutations

There are two ways to execute a Data Connect Mutation using the generated Web SDK:
- Using a Mutation Reference function, which returns a `MutationRef`
  - The `MutationRef` can be used as an argument to `executeMutation()`, which will execute the Mutation and return a `MutationPromise`
- Using an action shortcut function, which returns a `MutationPromise`
  - Calling the action shortcut function will execute the Mutation and return a `MutationPromise`

The following is true for both the action shortcut function and the `MutationRef` function:
- The `MutationPromise` returned will resolve to the result of the Mutation once it has finished executing
- If the Mutation accepts arguments, both the action shortcut function and the `MutationRef` function accept a single argument: an object that contains all the required variables (and the optional variables) for the Mutation
- Both functions can be called with or without passing in a `DataConnect` instance as an argument. If no `DataConnect` argument is passed in, then the generated SDK will call `getDataConnect(connectorConfig)` behind the scenes for you.

Below are examples of how to use the `default` connector's generated functions to execute each mutation. You can also follow the examples from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#using-mutations).

## UpsertProfile
You can execute the `UpsertProfile` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
upsertProfile(vars: UpsertProfileVariables): MutationPromise<UpsertProfileData, UpsertProfileVariables>;

interface UpsertProfileRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpsertProfileVariables): MutationRef<UpsertProfileData, UpsertProfileVariables>;
}
export const upsertProfileRef: UpsertProfileRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
upsertProfile(dc: DataConnect, vars: UpsertProfileVariables): MutationPromise<UpsertProfileData, UpsertProfileVariables>;

interface UpsertProfileRef {
  ...
  (dc: DataConnect, vars: UpsertProfileVariables): MutationRef<UpsertProfileData, UpsertProfileVariables>;
}
export const upsertProfileRef: UpsertProfileRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the upsertProfileRef:
```typescript
const name = upsertProfileRef.operationName;
console.log(name);
```

### Variables
The `UpsertProfile` mutation requires an argument of type `UpsertProfileVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpsertProfileVariables {
  id: string;
  fullName: string;
  birthDate?: DateString | null;
  gender?: string | null;
  height?: number | null;
  weight?: number | null;
  isSmoker?: boolean | null;
  hasDiabetes?: boolean | null;
  hasHypertension?: boolean | null;
  hasThyroidIssue?: boolean | null;
  hasRenalIssue?: boolean | null;
  hasBoneIssue?: boolean | null;
  hasMuscularIssue?: boolean | null;
  hydrationTargetMl?: number | null;
  dailyCalorieTarget?: number | null;
  stepGoal?: number | null;
  weightGoal?: number | null;
  sleepStartTime?: string | null;
  sleepEndTime?: string | null;
  emergencyContactName?: string | null;
  emergencyContactRelation?: string | null;
  emergencyContactPhone?: string | null;
  consentAcceptedAt?: TimestampString | null;
  notificationsEnabled?: boolean | null;
  locationEnabled?: boolean | null;
  showInFeed?: boolean | null;
  userRole?: string | null;
  caregiverMode?: string | null;
  avatarIdentifier?: string | null;
}
```
### Return Type
Recall that executing the `UpsertProfile` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpsertProfileData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpsertProfileData {
  profile_upsert: Profile_Key;
}
```
### Using `UpsertProfile`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, upsertProfile, UpsertProfileVariables } from '@bragasaude/dataconnect';

// The `UpsertProfile` mutation requires an argument of type `UpsertProfileVariables`:
const upsertProfileVars: UpsertProfileVariables = {
  id: ..., 
  fullName: ..., 
  birthDate: ..., // optional
  gender: ..., // optional
  height: ..., // optional
  weight: ..., // optional
  isSmoker: ..., // optional
  hasDiabetes: ..., // optional
  hasHypertension: ..., // optional
  hasThyroidIssue: ..., // optional
  hasRenalIssue: ..., // optional
  hasBoneIssue: ..., // optional
  hasMuscularIssue: ..., // optional
  hydrationTargetMl: ..., // optional
  dailyCalorieTarget: ..., // optional
  stepGoal: ..., // optional
  weightGoal: ..., // optional
  sleepStartTime: ..., // optional
  sleepEndTime: ..., // optional
  emergencyContactName: ..., // optional
  emergencyContactRelation: ..., // optional
  emergencyContactPhone: ..., // optional
  consentAcceptedAt: ..., // optional
  notificationsEnabled: ..., // optional
  locationEnabled: ..., // optional
  showInFeed: ..., // optional
  userRole: ..., // optional
  caregiverMode: ..., // optional
  avatarIdentifier: ..., // optional
};

// Call the `upsertProfile()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await upsertProfile(upsertProfileVars);
// Variables can be defined inline as well.
const { data } = await upsertProfile({ id: ..., fullName: ..., birthDate: ..., gender: ..., height: ..., weight: ..., isSmoker: ..., hasDiabetes: ..., hasHypertension: ..., hasThyroidIssue: ..., hasRenalIssue: ..., hasBoneIssue: ..., hasMuscularIssue: ..., hydrationTargetMl: ..., dailyCalorieTarget: ..., stepGoal: ..., weightGoal: ..., sleepStartTime: ..., sleepEndTime: ..., emergencyContactName: ..., emergencyContactRelation: ..., emergencyContactPhone: ..., consentAcceptedAt: ..., notificationsEnabled: ..., locationEnabled: ..., showInFeed: ..., userRole: ..., caregiverMode: ..., avatarIdentifier: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await upsertProfile(dataConnect, upsertProfileVars);

console.log(data.profile_upsert);

// Or, you can use the `Promise` API.
upsertProfile(upsertProfileVars).then((response) => {
  const data = response.data;
  console.log(data.profile_upsert);
});
```

### Using `UpsertProfile`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, upsertProfileRef, UpsertProfileVariables } from '@bragasaude/dataconnect';

// The `UpsertProfile` mutation requires an argument of type `UpsertProfileVariables`:
const upsertProfileVars: UpsertProfileVariables = {
  id: ..., 
  fullName: ..., 
  birthDate: ..., // optional
  gender: ..., // optional
  height: ..., // optional
  weight: ..., // optional
  isSmoker: ..., // optional
  hasDiabetes: ..., // optional
  hasHypertension: ..., // optional
  hasThyroidIssue: ..., // optional
  hasRenalIssue: ..., // optional
  hasBoneIssue: ..., // optional
  hasMuscularIssue: ..., // optional
  hydrationTargetMl: ..., // optional
  dailyCalorieTarget: ..., // optional
  stepGoal: ..., // optional
  weightGoal: ..., // optional
  sleepStartTime: ..., // optional
  sleepEndTime: ..., // optional
  emergencyContactName: ..., // optional
  emergencyContactRelation: ..., // optional
  emergencyContactPhone: ..., // optional
  consentAcceptedAt: ..., // optional
  notificationsEnabled: ..., // optional
  locationEnabled: ..., // optional
  showInFeed: ..., // optional
  userRole: ..., // optional
  caregiverMode: ..., // optional
  avatarIdentifier: ..., // optional
};

// Call the `upsertProfileRef()` function to get a reference to the mutation.
const ref = upsertProfileRef(upsertProfileVars);
// Variables can be defined inline as well.
const ref = upsertProfileRef({ id: ..., fullName: ..., birthDate: ..., gender: ..., height: ..., weight: ..., isSmoker: ..., hasDiabetes: ..., hasHypertension: ..., hasThyroidIssue: ..., hasRenalIssue: ..., hasBoneIssue: ..., hasMuscularIssue: ..., hydrationTargetMl: ..., dailyCalorieTarget: ..., stepGoal: ..., weightGoal: ..., sleepStartTime: ..., sleepEndTime: ..., emergencyContactName: ..., emergencyContactRelation: ..., emergencyContactPhone: ..., consentAcceptedAt: ..., notificationsEnabled: ..., locationEnabled: ..., showInFeed: ..., userRole: ..., caregiverMode: ..., avatarIdentifier: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = upsertProfileRef(dataConnect, upsertProfileVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.profile_upsert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.profile_upsert);
});
```

## CreateVitalSign
You can execute the `CreateVitalSign` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
createVitalSign(vars: CreateVitalSignVariables): MutationPromise<CreateVitalSignData, CreateVitalSignVariables>;

interface CreateVitalSignRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateVitalSignVariables): MutationRef<CreateVitalSignData, CreateVitalSignVariables>;
}
export const createVitalSignRef: CreateVitalSignRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createVitalSign(dc: DataConnect, vars: CreateVitalSignVariables): MutationPromise<CreateVitalSignData, CreateVitalSignVariables>;

interface CreateVitalSignRef {
  ...
  (dc: DataConnect, vars: CreateVitalSignVariables): MutationRef<CreateVitalSignData, CreateVitalSignVariables>;
}
export const createVitalSignRef: CreateVitalSignRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createVitalSignRef:
```typescript
const name = createVitalSignRef.operationName;
console.log(name);
```

### Variables
The `CreateVitalSign` mutation requires an argument of type `CreateVitalSignVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateVitalSignVariables {
  userId: string;
  systolicPressure?: number | null;
  diastolicPressure?: number | null;
  heartRate?: number | null;
  glucoseLevel?: number | null;
  glucoseType?: string | null;
  hydrationMl?: number | null;
  measuredAt: TimestampString;
}
```
### Return Type
Recall that executing the `CreateVitalSign` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateVitalSignData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateVitalSignData {
  vitalSign_insert: VitalSign_Key;
}
```
### Using `CreateVitalSign`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createVitalSign, CreateVitalSignVariables } from '@bragasaude/dataconnect';

// The `CreateVitalSign` mutation requires an argument of type `CreateVitalSignVariables`:
const createVitalSignVars: CreateVitalSignVariables = {
  userId: ..., 
  systolicPressure: ..., // optional
  diastolicPressure: ..., // optional
  heartRate: ..., // optional
  glucoseLevel: ..., // optional
  glucoseType: ..., // optional
  hydrationMl: ..., // optional
  measuredAt: ..., 
};

// Call the `createVitalSign()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createVitalSign(createVitalSignVars);
// Variables can be defined inline as well.
const { data } = await createVitalSign({ userId: ..., systolicPressure: ..., diastolicPressure: ..., heartRate: ..., glucoseLevel: ..., glucoseType: ..., hydrationMl: ..., measuredAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createVitalSign(dataConnect, createVitalSignVars);

console.log(data.vitalSign_insert);

// Or, you can use the `Promise` API.
createVitalSign(createVitalSignVars).then((response) => {
  const data = response.data;
  console.log(data.vitalSign_insert);
});
```

### Using `CreateVitalSign`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createVitalSignRef, CreateVitalSignVariables } from '@bragasaude/dataconnect';

// The `CreateVitalSign` mutation requires an argument of type `CreateVitalSignVariables`:
const createVitalSignVars: CreateVitalSignVariables = {
  userId: ..., 
  systolicPressure: ..., // optional
  diastolicPressure: ..., // optional
  heartRate: ..., // optional
  glucoseLevel: ..., // optional
  glucoseType: ..., // optional
  hydrationMl: ..., // optional
  measuredAt: ..., 
};

// Call the `createVitalSignRef()` function to get a reference to the mutation.
const ref = createVitalSignRef(createVitalSignVars);
// Variables can be defined inline as well.
const ref = createVitalSignRef({ userId: ..., systolicPressure: ..., diastolicPressure: ..., heartRate: ..., glucoseLevel: ..., glucoseType: ..., hydrationMl: ..., measuredAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createVitalSignRef(dataConnect, createVitalSignVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.vitalSign_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.vitalSign_insert);
});
```

## CreateMedication
You can execute the `CreateMedication` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
createMedication(vars: CreateMedicationVariables): MutationPromise<CreateMedicationData, CreateMedicationVariables>;

interface CreateMedicationRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMedicationVariables): MutationRef<CreateMedicationData, CreateMedicationVariables>;
}
export const createMedicationRef: CreateMedicationRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createMedication(dc: DataConnect, vars: CreateMedicationVariables): MutationPromise<CreateMedicationData, CreateMedicationVariables>;

interface CreateMedicationRef {
  ...
  (dc: DataConnect, vars: CreateMedicationVariables): MutationRef<CreateMedicationData, CreateMedicationVariables>;
}
export const createMedicationRef: CreateMedicationRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createMedicationRef:
```typescript
const name = createMedicationRef.operationName;
console.log(name);
```

### Variables
The `CreateMedication` mutation requires an argument of type `CreateMedicationVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateMedicationVariables {
  userId: string;
  name: string;
  dosageMg?: number | null;
  pillQuantity?: number | null;
  scheduleTime: string;
}
```
### Return Type
Recall that executing the `CreateMedication` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateMedicationData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateMedicationData {
  medication_insert: Medication_Key;
}
```
### Using `CreateMedication`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createMedication, CreateMedicationVariables } from '@bragasaude/dataconnect';

// The `CreateMedication` mutation requires an argument of type `CreateMedicationVariables`:
const createMedicationVars: CreateMedicationVariables = {
  userId: ..., 
  name: ..., 
  dosageMg: ..., // optional
  pillQuantity: ..., // optional
  scheduleTime: ..., 
};

// Call the `createMedication()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createMedication(createMedicationVars);
// Variables can be defined inline as well.
const { data } = await createMedication({ userId: ..., name: ..., dosageMg: ..., pillQuantity: ..., scheduleTime: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createMedication(dataConnect, createMedicationVars);

console.log(data.medication_insert);

// Or, you can use the `Promise` API.
createMedication(createMedicationVars).then((response) => {
  const data = response.data;
  console.log(data.medication_insert);
});
```

### Using `CreateMedication`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createMedicationRef, CreateMedicationVariables } from '@bragasaude/dataconnect';

// The `CreateMedication` mutation requires an argument of type `CreateMedicationVariables`:
const createMedicationVars: CreateMedicationVariables = {
  userId: ..., 
  name: ..., 
  dosageMg: ..., // optional
  pillQuantity: ..., // optional
  scheduleTime: ..., 
};

// Call the `createMedicationRef()` function to get a reference to the mutation.
const ref = createMedicationRef(createMedicationVars);
// Variables can be defined inline as well.
const ref = createMedicationRef({ userId: ..., name: ..., dosageMg: ..., pillQuantity: ..., scheduleTime: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createMedicationRef(dataConnect, createMedicationVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.medication_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.medication_insert);
});
```

## LogMedicationTaken
You can execute the `LogMedicationTaken` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
logMedicationTaken(vars: LogMedicationTakenVariables): MutationPromise<LogMedicationTakenData, LogMedicationTakenVariables>;

interface LogMedicationTakenRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: LogMedicationTakenVariables): MutationRef<LogMedicationTakenData, LogMedicationTakenVariables>;
}
export const logMedicationTakenRef: LogMedicationTakenRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
logMedicationTaken(dc: DataConnect, vars: LogMedicationTakenVariables): MutationPromise<LogMedicationTakenData, LogMedicationTakenVariables>;

interface LogMedicationTakenRef {
  ...
  (dc: DataConnect, vars: LogMedicationTakenVariables): MutationRef<LogMedicationTakenData, LogMedicationTakenVariables>;
}
export const logMedicationTakenRef: LogMedicationTakenRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the logMedicationTakenRef:
```typescript
const name = logMedicationTakenRef.operationName;
console.log(name);
```

### Variables
The `LogMedicationTaken` mutation requires an argument of type `LogMedicationTakenVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface LogMedicationTakenVariables {
  userId: string;
  medicationId: UUIDString;
  takenAt: TimestampString;
}
```
### Return Type
Recall that executing the `LogMedicationTaken` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `LogMedicationTakenData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface LogMedicationTakenData {
  medicationLog_insert: MedicationLog_Key;
}
```
### Using `LogMedicationTaken`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, logMedicationTaken, LogMedicationTakenVariables } from '@bragasaude/dataconnect';

// The `LogMedicationTaken` mutation requires an argument of type `LogMedicationTakenVariables`:
const logMedicationTakenVars: LogMedicationTakenVariables = {
  userId: ..., 
  medicationId: ..., 
  takenAt: ..., 
};

// Call the `logMedicationTaken()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await logMedicationTaken(logMedicationTakenVars);
// Variables can be defined inline as well.
const { data } = await logMedicationTaken({ userId: ..., medicationId: ..., takenAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await logMedicationTaken(dataConnect, logMedicationTakenVars);

console.log(data.medicationLog_insert);

// Or, you can use the `Promise` API.
logMedicationTaken(logMedicationTakenVars).then((response) => {
  const data = response.data;
  console.log(data.medicationLog_insert);
});
```

### Using `LogMedicationTaken`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, logMedicationTakenRef, LogMedicationTakenVariables } from '@bragasaude/dataconnect';

// The `LogMedicationTaken` mutation requires an argument of type `LogMedicationTakenVariables`:
const logMedicationTakenVars: LogMedicationTakenVariables = {
  userId: ..., 
  medicationId: ..., 
  takenAt: ..., 
};

// Call the `logMedicationTakenRef()` function to get a reference to the mutation.
const ref = logMedicationTakenRef(logMedicationTakenVars);
// Variables can be defined inline as well.
const ref = logMedicationTakenRef({ userId: ..., medicationId: ..., takenAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = logMedicationTakenRef(dataConnect, logMedicationTakenVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.medicationLog_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.medicationLog_insert);
});
```

## CreateExam
You can execute the `CreateExam` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
createExam(vars: CreateExamVariables): MutationPromise<CreateExamData, CreateExamVariables>;

interface CreateExamRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateExamVariables): MutationRef<CreateExamData, CreateExamVariables>;
}
export const createExamRef: CreateExamRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createExam(dc: DataConnect, vars: CreateExamVariables): MutationPromise<CreateExamData, CreateExamVariables>;

interface CreateExamRef {
  ...
  (dc: DataConnect, vars: CreateExamVariables): MutationRef<CreateExamData, CreateExamVariables>;
}
export const createExamRef: CreateExamRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createExamRef:
```typescript
const name = createExamRef.operationName;
console.log(name);
```

### Variables
The `CreateExam` mutation requires an argument of type `CreateExamVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateExamVariables {
  userId: string;
  title: string;
  category: string;
  examDate: DateString;
  fileUrl: string;
  aiExtractedData?: string | null;
}
```
### Return Type
Recall that executing the `CreateExam` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateExamData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateExamData {
  exam_insert: Exam_Key;
}
```
### Using `CreateExam`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createExam, CreateExamVariables } from '@bragasaude/dataconnect';

// The `CreateExam` mutation requires an argument of type `CreateExamVariables`:
const createExamVars: CreateExamVariables = {
  userId: ..., 
  title: ..., 
  category: ..., 
  examDate: ..., 
  fileUrl: ..., 
  aiExtractedData: ..., // optional
};

// Call the `createExam()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createExam(createExamVars);
// Variables can be defined inline as well.
const { data } = await createExam({ userId: ..., title: ..., category: ..., examDate: ..., fileUrl: ..., aiExtractedData: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createExam(dataConnect, createExamVars);

console.log(data.exam_insert);

// Or, you can use the `Promise` API.
createExam(createExamVars).then((response) => {
  const data = response.data;
  console.log(data.exam_insert);
});
```

### Using `CreateExam`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createExamRef, CreateExamVariables } from '@bragasaude/dataconnect';

// The `CreateExam` mutation requires an argument of type `CreateExamVariables`:
const createExamVars: CreateExamVariables = {
  userId: ..., 
  title: ..., 
  category: ..., 
  examDate: ..., 
  fileUrl: ..., 
  aiExtractedData: ..., // optional
};

// Call the `createExamRef()` function to get a reference to the mutation.
const ref = createExamRef(createExamVars);
// Variables can be defined inline as well.
const ref = createExamRef({ userId: ..., title: ..., category: ..., examDate: ..., fileUrl: ..., aiExtractedData: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createExamRef(dataConnect, createExamVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.exam_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.exam_insert);
});
```

## CreateExamItem
You can execute the `CreateExamItem` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
createExamItem(vars: CreateExamItemVariables): MutationPromise<CreateExamItemData, CreateExamItemVariables>;

interface CreateExamItemRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateExamItemVariables): MutationRef<CreateExamItemData, CreateExamItemVariables>;
}
export const createExamItemRef: CreateExamItemRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createExamItem(dc: DataConnect, vars: CreateExamItemVariables): MutationPromise<CreateExamItemData, CreateExamItemVariables>;

interface CreateExamItemRef {
  ...
  (dc: DataConnect, vars: CreateExamItemVariables): MutationRef<CreateExamItemData, CreateExamItemVariables>;
}
export const createExamItemRef: CreateExamItemRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createExamItemRef:
```typescript
const name = createExamItemRef.operationName;
console.log(name);
```

### Variables
The `CreateExamItem` mutation requires an argument of type `CreateExamItemVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateExamItemVariables {
  examId: UUIDString;
  userId: string;
  itemKey: string;
  itemName: string;
  valueNumeric?: number | null;
  valueText?: string | null;
  unit?: string | null;
  referenceText?: string | null;
  status?: string | null;
  measuredAt?: TimestampString | null;
}
```
### Return Type
Recall that executing the `CreateExamItem` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateExamItemData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateExamItemData {
  examItem_insert: ExamItem_Key;
}
```
### Using `CreateExamItem`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createExamItem, CreateExamItemVariables } from '@bragasaude/dataconnect';

// The `CreateExamItem` mutation requires an argument of type `CreateExamItemVariables`:
const createExamItemVars: CreateExamItemVariables = {
  examId: ..., 
  userId: ..., 
  itemKey: ..., 
  itemName: ..., 
  valueNumeric: ..., // optional
  valueText: ..., // optional
  unit: ..., // optional
  referenceText: ..., // optional
  status: ..., // optional
  measuredAt: ..., // optional
};

// Call the `createExamItem()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createExamItem(createExamItemVars);
// Variables can be defined inline as well.
const { data } = await createExamItem({ examId: ..., userId: ..., itemKey: ..., itemName: ..., valueNumeric: ..., valueText: ..., unit: ..., referenceText: ..., status: ..., measuredAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createExamItem(dataConnect, createExamItemVars);

console.log(data.examItem_insert);

// Or, you can use the `Promise` API.
createExamItem(createExamItemVars).then((response) => {
  const data = response.data;
  console.log(data.examItem_insert);
});
```

### Using `CreateExamItem`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createExamItemRef, CreateExamItemVariables } from '@bragasaude/dataconnect';

// The `CreateExamItem` mutation requires an argument of type `CreateExamItemVariables`:
const createExamItemVars: CreateExamItemVariables = {
  examId: ..., 
  userId: ..., 
  itemKey: ..., 
  itemName: ..., 
  valueNumeric: ..., // optional
  valueText: ..., // optional
  unit: ..., // optional
  referenceText: ..., // optional
  status: ..., // optional
  measuredAt: ..., // optional
};

// Call the `createExamItemRef()` function to get a reference to the mutation.
const ref = createExamItemRef(createExamItemVars);
// Variables can be defined inline as well.
const ref = createExamItemRef({ examId: ..., userId: ..., itemKey: ..., itemName: ..., valueNumeric: ..., valueText: ..., unit: ..., referenceText: ..., status: ..., measuredAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createExamItemRef(dataConnect, createExamItemVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.examItem_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.examItem_insert);
});
```

## UpdateExamItem
You can execute the `UpdateExamItem` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
updateExamItem(vars: UpdateExamItemVariables): MutationPromise<UpdateExamItemData, UpdateExamItemVariables>;

interface UpdateExamItemRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateExamItemVariables): MutationRef<UpdateExamItemData, UpdateExamItemVariables>;
}
export const updateExamItemRef: UpdateExamItemRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateExamItem(dc: DataConnect, vars: UpdateExamItemVariables): MutationPromise<UpdateExamItemData, UpdateExamItemVariables>;

interface UpdateExamItemRef {
  ...
  (dc: DataConnect, vars: UpdateExamItemVariables): MutationRef<UpdateExamItemData, UpdateExamItemVariables>;
}
export const updateExamItemRef: UpdateExamItemRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateExamItemRef:
```typescript
const name = updateExamItemRef.operationName;
console.log(name);
```

### Variables
The `UpdateExamItem` mutation requires an argument of type `UpdateExamItemVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateExamItemVariables {
  id: UUIDString;
  userId: string;
  status: string;
}
```
### Return Type
Recall that executing the `UpdateExamItem` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateExamItemData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateExamItemData {
  examItem_updateMany: number;
}
```
### Using `UpdateExamItem`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateExamItem, UpdateExamItemVariables } from '@bragasaude/dataconnect';

// The `UpdateExamItem` mutation requires an argument of type `UpdateExamItemVariables`:
const updateExamItemVars: UpdateExamItemVariables = {
  id: ..., 
  userId: ..., 
  status: ..., 
};

// Call the `updateExamItem()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateExamItem(updateExamItemVars);
// Variables can be defined inline as well.
const { data } = await updateExamItem({ id: ..., userId: ..., status: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateExamItem(dataConnect, updateExamItemVars);

console.log(data.examItem_updateMany);

// Or, you can use the `Promise` API.
updateExamItem(updateExamItemVars).then((response) => {
  const data = response.data;
  console.log(data.examItem_updateMany);
});
```

### Using `UpdateExamItem`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateExamItemRef, UpdateExamItemVariables } from '@bragasaude/dataconnect';

// The `UpdateExamItem` mutation requires an argument of type `UpdateExamItemVariables`:
const updateExamItemVars: UpdateExamItemVariables = {
  id: ..., 
  userId: ..., 
  status: ..., 
};

// Call the `updateExamItemRef()` function to get a reference to the mutation.
const ref = updateExamItemRef(updateExamItemVars);
// Variables can be defined inline as well.
const ref = updateExamItemRef({ id: ..., userId: ..., status: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateExamItemRef(dataConnect, updateExamItemVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.examItem_updateMany);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.examItem_updateMany);
});
```

## UpsertExamItem
You can execute the `UpsertExamItem` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
upsertExamItem(vars: UpsertExamItemVariables): MutationPromise<UpsertExamItemData, UpsertExamItemVariables>;

interface UpsertExamItemRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpsertExamItemVariables): MutationRef<UpsertExamItemData, UpsertExamItemVariables>;
}
export const upsertExamItemRef: UpsertExamItemRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
upsertExamItem(dc: DataConnect, vars: UpsertExamItemVariables): MutationPromise<UpsertExamItemData, UpsertExamItemVariables>;

interface UpsertExamItemRef {
  ...
  (dc: DataConnect, vars: UpsertExamItemVariables): MutationRef<UpsertExamItemData, UpsertExamItemVariables>;
}
export const upsertExamItemRef: UpsertExamItemRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the upsertExamItemRef:
```typescript
const name = upsertExamItemRef.operationName;
console.log(name);
```

### Variables
The `UpsertExamItem` mutation requires an argument of type `UpsertExamItemVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpsertExamItemVariables {
  id?: UUIDString | null;
  examId: UUIDString;
  userId: string;
  itemKey: string;
  itemName: string;
  valueNumeric?: number | null;
  valueText?: string | null;
  unit?: string | null;
  referenceText?: string | null;
  status?: string | null;
  measuredAt?: TimestampString | null;
}
```
### Return Type
Recall that executing the `UpsertExamItem` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpsertExamItemData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpsertExamItemData {
  examItem_upsert: ExamItem_Key;
}
```
### Using `UpsertExamItem`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, upsertExamItem, UpsertExamItemVariables } from '@bragasaude/dataconnect';

// The `UpsertExamItem` mutation requires an argument of type `UpsertExamItemVariables`:
const upsertExamItemVars: UpsertExamItemVariables = {
  id: ..., // optional
  examId: ..., 
  userId: ..., 
  itemKey: ..., 
  itemName: ..., 
  valueNumeric: ..., // optional
  valueText: ..., // optional
  unit: ..., // optional
  referenceText: ..., // optional
  status: ..., // optional
  measuredAt: ..., // optional
};

// Call the `upsertExamItem()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await upsertExamItem(upsertExamItemVars);
// Variables can be defined inline as well.
const { data } = await upsertExamItem({ id: ..., examId: ..., userId: ..., itemKey: ..., itemName: ..., valueNumeric: ..., valueText: ..., unit: ..., referenceText: ..., status: ..., measuredAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await upsertExamItem(dataConnect, upsertExamItemVars);

console.log(data.examItem_upsert);

// Or, you can use the `Promise` API.
upsertExamItem(upsertExamItemVars).then((response) => {
  const data = response.data;
  console.log(data.examItem_upsert);
});
```

### Using `UpsertExamItem`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, upsertExamItemRef, UpsertExamItemVariables } from '@bragasaude/dataconnect';

// The `UpsertExamItem` mutation requires an argument of type `UpsertExamItemVariables`:
const upsertExamItemVars: UpsertExamItemVariables = {
  id: ..., // optional
  examId: ..., 
  userId: ..., 
  itemKey: ..., 
  itemName: ..., 
  valueNumeric: ..., // optional
  valueText: ..., // optional
  unit: ..., // optional
  referenceText: ..., // optional
  status: ..., // optional
  measuredAt: ..., // optional
};

// Call the `upsertExamItemRef()` function to get a reference to the mutation.
const ref = upsertExamItemRef(upsertExamItemVars);
// Variables can be defined inline as well.
const ref = upsertExamItemRef({ id: ..., examId: ..., userId: ..., itemKey: ..., itemName: ..., valueNumeric: ..., valueText: ..., unit: ..., referenceText: ..., status: ..., measuredAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = upsertExamItemRef(dataConnect, upsertExamItemVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.examItem_upsert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.examItem_upsert);
});
```

## UpsertDailyMetric
You can execute the `UpsertDailyMetric` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
upsertDailyMetric(vars: UpsertDailyMetricVariables): MutationPromise<UpsertDailyMetricData, UpsertDailyMetricVariables>;

interface UpsertDailyMetricRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpsertDailyMetricVariables): MutationRef<UpsertDailyMetricData, UpsertDailyMetricVariables>;
}
export const upsertDailyMetricRef: UpsertDailyMetricRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
upsertDailyMetric(dc: DataConnect, vars: UpsertDailyMetricVariables): MutationPromise<UpsertDailyMetricData, UpsertDailyMetricVariables>;

interface UpsertDailyMetricRef {
  ...
  (dc: DataConnect, vars: UpsertDailyMetricVariables): MutationRef<UpsertDailyMetricData, UpsertDailyMetricVariables>;
}
export const upsertDailyMetricRef: UpsertDailyMetricRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the upsertDailyMetricRef:
```typescript
const name = upsertDailyMetricRef.operationName;
console.log(name);
```

### Variables
The `UpsertDailyMetric` mutation requires an argument of type `UpsertDailyMetricVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpsertDailyMetricVariables {
  id: UUIDString;
  userId: string;
  date: DateString;
  steps: number;
  distanceMeters: number;
  distanceGpsMeters?: number | null;
  distanceStepsMeters?: number | null;
  distanceFinalMeters?: number | null;
  reliabilityScore?: number | null;
  caloriesBurned: number;
  activeMinutes: number;
}
```
### Return Type
Recall that executing the `UpsertDailyMetric` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpsertDailyMetricData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpsertDailyMetricData {
  dailyMetric_upsert: DailyMetric_Key;
}
```
### Using `UpsertDailyMetric`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, upsertDailyMetric, UpsertDailyMetricVariables } from '@bragasaude/dataconnect';

// The `UpsertDailyMetric` mutation requires an argument of type `UpsertDailyMetricVariables`:
const upsertDailyMetricVars: UpsertDailyMetricVariables = {
  id: ..., 
  userId: ..., 
  date: ..., 
  steps: ..., 
  distanceMeters: ..., 
  distanceGpsMeters: ..., // optional
  distanceStepsMeters: ..., // optional
  distanceFinalMeters: ..., // optional
  reliabilityScore: ..., // optional
  caloriesBurned: ..., 
  activeMinutes: ..., 
};

// Call the `upsertDailyMetric()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await upsertDailyMetric(upsertDailyMetricVars);
// Variables can be defined inline as well.
const { data } = await upsertDailyMetric({ id: ..., userId: ..., date: ..., steps: ..., distanceMeters: ..., distanceGpsMeters: ..., distanceStepsMeters: ..., distanceFinalMeters: ..., reliabilityScore: ..., caloriesBurned: ..., activeMinutes: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await upsertDailyMetric(dataConnect, upsertDailyMetricVars);

console.log(data.dailyMetric_upsert);

// Or, you can use the `Promise` API.
upsertDailyMetric(upsertDailyMetricVars).then((response) => {
  const data = response.data;
  console.log(data.dailyMetric_upsert);
});
```

### Using `UpsertDailyMetric`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, upsertDailyMetricRef, UpsertDailyMetricVariables } from '@bragasaude/dataconnect';

// The `UpsertDailyMetric` mutation requires an argument of type `UpsertDailyMetricVariables`:
const upsertDailyMetricVars: UpsertDailyMetricVariables = {
  id: ..., 
  userId: ..., 
  date: ..., 
  steps: ..., 
  distanceMeters: ..., 
  distanceGpsMeters: ..., // optional
  distanceStepsMeters: ..., // optional
  distanceFinalMeters: ..., // optional
  reliabilityScore: ..., // optional
  caloriesBurned: ..., 
  activeMinutes: ..., 
};

// Call the `upsertDailyMetricRef()` function to get a reference to the mutation.
const ref = upsertDailyMetricRef(upsertDailyMetricVars);
// Variables can be defined inline as well.
const ref = upsertDailyMetricRef({ id: ..., userId: ..., date: ..., steps: ..., distanceMeters: ..., distanceGpsMeters: ..., distanceStepsMeters: ..., distanceFinalMeters: ..., reliabilityScore: ..., caloriesBurned: ..., activeMinutes: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = upsertDailyMetricRef(dataConnect, upsertDailyMetricVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.dailyMetric_upsert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.dailyMetric_upsert);
});
```

## CreateFeedback
You can execute the `CreateFeedback` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
createFeedback(vars: CreateFeedbackVariables): MutationPromise<CreateFeedbackData, CreateFeedbackVariables>;

interface CreateFeedbackRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateFeedbackVariables): MutationRef<CreateFeedbackData, CreateFeedbackVariables>;
}
export const createFeedbackRef: CreateFeedbackRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createFeedback(dc: DataConnect, vars: CreateFeedbackVariables): MutationPromise<CreateFeedbackData, CreateFeedbackVariables>;

interface CreateFeedbackRef {
  ...
  (dc: DataConnect, vars: CreateFeedbackVariables): MutationRef<CreateFeedbackData, CreateFeedbackVariables>;
}
export const createFeedbackRef: CreateFeedbackRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createFeedbackRef:
```typescript
const name = createFeedbackRef.operationName;
console.log(name);
```

### Variables
The `CreateFeedback` mutation requires an argument of type `CreateFeedbackVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateFeedbackVariables {
  userEmail?: string | null;
  userName?: string | null;
  category: string;
  title?: string | null;
  message: string;
  inputMethod?: string | null;
  appVersion?: string | null;
  deviceInfo?: string | null;
  createdAt: TimestampString;
}
```
### Return Type
Recall that executing the `CreateFeedback` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateFeedbackData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateFeedbackData {
  feedback_insert: Feedback_Key;
}
```
### Using `CreateFeedback`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createFeedback, CreateFeedbackVariables } from '@bragasaude/dataconnect';

// The `CreateFeedback` mutation requires an argument of type `CreateFeedbackVariables`:
const createFeedbackVars: CreateFeedbackVariables = {
  userEmail: ..., // optional
  userName: ..., // optional
  category: ..., 
  title: ..., // optional
  message: ..., 
  inputMethod: ..., // optional
  appVersion: ..., // optional
  deviceInfo: ..., // optional
  createdAt: ..., 
};

// Call the `createFeedback()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createFeedback(createFeedbackVars);
// Variables can be defined inline as well.
const { data } = await createFeedback({ userEmail: ..., userName: ..., category: ..., title: ..., message: ..., inputMethod: ..., appVersion: ..., deviceInfo: ..., createdAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createFeedback(dataConnect, createFeedbackVars);

console.log(data.feedback_insert);

// Or, you can use the `Promise` API.
createFeedback(createFeedbackVars).then((response) => {
  const data = response.data;
  console.log(data.feedback_insert);
});
```

### Using `CreateFeedback`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createFeedbackRef, CreateFeedbackVariables } from '@bragasaude/dataconnect';

// The `CreateFeedback` mutation requires an argument of type `CreateFeedbackVariables`:
const createFeedbackVars: CreateFeedbackVariables = {
  userEmail: ..., // optional
  userName: ..., // optional
  category: ..., 
  title: ..., // optional
  message: ..., 
  inputMethod: ..., // optional
  appVersion: ..., // optional
  deviceInfo: ..., // optional
  createdAt: ..., 
};

// Call the `createFeedbackRef()` function to get a reference to the mutation.
const ref = createFeedbackRef(createFeedbackVars);
// Variables can be defined inline as well.
const ref = createFeedbackRef({ userEmail: ..., userName: ..., category: ..., title: ..., message: ..., inputMethod: ..., appVersion: ..., deviceInfo: ..., createdAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createFeedbackRef(dataConnect, createFeedbackVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.feedback_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.feedback_insert);
});
```

## UpdateProfileGamification
You can execute the `UpdateProfileGamification` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
updateProfileGamification(vars: UpdateProfileGamificationVariables): MutationPromise<UpdateProfileGamificationData, UpdateProfileGamificationVariables>;

interface UpdateProfileGamificationRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateProfileGamificationVariables): MutationRef<UpdateProfileGamificationData, UpdateProfileGamificationVariables>;
}
export const updateProfileGamificationRef: UpdateProfileGamificationRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateProfileGamification(dc: DataConnect, vars: UpdateProfileGamificationVariables): MutationPromise<UpdateProfileGamificationData, UpdateProfileGamificationVariables>;

interface UpdateProfileGamificationRef {
  ...
  (dc: DataConnect, vars: UpdateProfileGamificationVariables): MutationRef<UpdateProfileGamificationData, UpdateProfileGamificationVariables>;
}
export const updateProfileGamificationRef: UpdateProfileGamificationRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateProfileGamificationRef:
```typescript
const name = updateProfileGamificationRef.operationName;
console.log(name);
```

### Variables
The `UpdateProfileGamification` mutation requires an argument of type `UpdateProfileGamificationVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateProfileGamificationVariables {
  userId: string;
  currentXp?: number | null;
  totalXp?: number | null;
  currentLevel?: number | null;
  currentStreak?: number | null;
  lastXpAt?: TimestampString | null;
}
```
### Return Type
Recall that executing the `UpdateProfileGamification` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateProfileGamificationData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateProfileGamificationData {
  profile_update?: Profile_Key | null;
}
```
### Using `UpdateProfileGamification`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateProfileGamification, UpdateProfileGamificationVariables } from '@bragasaude/dataconnect';

// The `UpdateProfileGamification` mutation requires an argument of type `UpdateProfileGamificationVariables`:
const updateProfileGamificationVars: UpdateProfileGamificationVariables = {
  userId: ..., 
  currentXp: ..., // optional
  totalXp: ..., // optional
  currentLevel: ..., // optional
  currentStreak: ..., // optional
  lastXpAt: ..., // optional
};

// Call the `updateProfileGamification()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateProfileGamification(updateProfileGamificationVars);
// Variables can be defined inline as well.
const { data } = await updateProfileGamification({ userId: ..., currentXp: ..., totalXp: ..., currentLevel: ..., currentStreak: ..., lastXpAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateProfileGamification(dataConnect, updateProfileGamificationVars);

console.log(data.profile_update);

// Or, you can use the `Promise` API.
updateProfileGamification(updateProfileGamificationVars).then((response) => {
  const data = response.data;
  console.log(data.profile_update);
});
```

### Using `UpdateProfileGamification`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateProfileGamificationRef, UpdateProfileGamificationVariables } from '@bragasaude/dataconnect';

// The `UpdateProfileGamification` mutation requires an argument of type `UpdateProfileGamificationVariables`:
const updateProfileGamificationVars: UpdateProfileGamificationVariables = {
  userId: ..., 
  currentXp: ..., // optional
  totalXp: ..., // optional
  currentLevel: ..., // optional
  currentStreak: ..., // optional
  lastXpAt: ..., // optional
};

// Call the `updateProfileGamificationRef()` function to get a reference to the mutation.
const ref = updateProfileGamificationRef(updateProfileGamificationVars);
// Variables can be defined inline as well.
const ref = updateProfileGamificationRef({ userId: ..., currentXp: ..., totalXp: ..., currentLevel: ..., currentStreak: ..., lastXpAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateProfileGamificationRef(dataConnect, updateProfileGamificationVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.profile_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.profile_update);
});
```

## CreateLeagueCycle
You can execute the `CreateLeagueCycle` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
createLeagueCycle(vars: CreateLeagueCycleVariables): MutationPromise<CreateLeagueCycleData, CreateLeagueCycleVariables>;

interface CreateLeagueCycleRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateLeagueCycleVariables): MutationRef<CreateLeagueCycleData, CreateLeagueCycleVariables>;
}
export const createLeagueCycleRef: CreateLeagueCycleRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createLeagueCycle(dc: DataConnect, vars: CreateLeagueCycleVariables): MutationPromise<CreateLeagueCycleData, CreateLeagueCycleVariables>;

interface CreateLeagueCycleRef {
  ...
  (dc: DataConnect, vars: CreateLeagueCycleVariables): MutationRef<CreateLeagueCycleData, CreateLeagueCycleVariables>;
}
export const createLeagueCycleRef: CreateLeagueCycleRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createLeagueCycleRef:
```typescript
const name = createLeagueCycleRef.operationName;
console.log(name);
```

### Variables
The `CreateLeagueCycle` mutation requires an argument of type `CreateLeagueCycleVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateLeagueCycleVariables {
  level: number;
  weekStartDate: DateString;
  weekEndDate: DateString;
  status: string;
}
```
### Return Type
Recall that executing the `CreateLeagueCycle` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateLeagueCycleData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateLeagueCycleData {
  leagueCycle_insert: LeagueCycle_Key;
}
```
### Using `CreateLeagueCycle`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createLeagueCycle, CreateLeagueCycleVariables } from '@bragasaude/dataconnect';

// The `CreateLeagueCycle` mutation requires an argument of type `CreateLeagueCycleVariables`:
const createLeagueCycleVars: CreateLeagueCycleVariables = {
  level: ..., 
  weekStartDate: ..., 
  weekEndDate: ..., 
  status: ..., 
};

// Call the `createLeagueCycle()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createLeagueCycle(createLeagueCycleVars);
// Variables can be defined inline as well.
const { data } = await createLeagueCycle({ level: ..., weekStartDate: ..., weekEndDate: ..., status: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createLeagueCycle(dataConnect, createLeagueCycleVars);

console.log(data.leagueCycle_insert);

// Or, you can use the `Promise` API.
createLeagueCycle(createLeagueCycleVars).then((response) => {
  const data = response.data;
  console.log(data.leagueCycle_insert);
});
```

### Using `CreateLeagueCycle`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createLeagueCycleRef, CreateLeagueCycleVariables } from '@bragasaude/dataconnect';

// The `CreateLeagueCycle` mutation requires an argument of type `CreateLeagueCycleVariables`:
const createLeagueCycleVars: CreateLeagueCycleVariables = {
  level: ..., 
  weekStartDate: ..., 
  weekEndDate: ..., 
  status: ..., 
};

// Call the `createLeagueCycleRef()` function to get a reference to the mutation.
const ref = createLeagueCycleRef(createLeagueCycleVars);
// Variables can be defined inline as well.
const ref = createLeagueCycleRef({ level: ..., weekStartDate: ..., weekEndDate: ..., status: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createLeagueCycleRef(dataConnect, createLeagueCycleVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.leagueCycle_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.leagueCycle_insert);
});
```

## JoinLeagueCycle
You can execute the `JoinLeagueCycle` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
joinLeagueCycle(vars: JoinLeagueCycleVariables): MutationPromise<JoinLeagueCycleData, JoinLeagueCycleVariables>;

interface JoinLeagueCycleRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: JoinLeagueCycleVariables): MutationRef<JoinLeagueCycleData, JoinLeagueCycleVariables>;
}
export const joinLeagueCycleRef: JoinLeagueCycleRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
joinLeagueCycle(dc: DataConnect, vars: JoinLeagueCycleVariables): MutationPromise<JoinLeagueCycleData, JoinLeagueCycleVariables>;

interface JoinLeagueCycleRef {
  ...
  (dc: DataConnect, vars: JoinLeagueCycleVariables): MutationRef<JoinLeagueCycleData, JoinLeagueCycleVariables>;
}
export const joinLeagueCycleRef: JoinLeagueCycleRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the joinLeagueCycleRef:
```typescript
const name = joinLeagueCycleRef.operationName;
console.log(name);
```

### Variables
The `JoinLeagueCycle` mutation requires an argument of type `JoinLeagueCycleVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface JoinLeagueCycleVariables {
  userId: string;
  cycleId: UUIDString;
}
```
### Return Type
Recall that executing the `JoinLeagueCycle` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `JoinLeagueCycleData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface JoinLeagueCycleData {
  leagueMembership_insert: LeagueMembership_Key;
}
```
### Using `JoinLeagueCycle`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, joinLeagueCycle, JoinLeagueCycleVariables } from '@bragasaude/dataconnect';

// The `JoinLeagueCycle` mutation requires an argument of type `JoinLeagueCycleVariables`:
const joinLeagueCycleVars: JoinLeagueCycleVariables = {
  userId: ..., 
  cycleId: ..., 
};

// Call the `joinLeagueCycle()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await joinLeagueCycle(joinLeagueCycleVars);
// Variables can be defined inline as well.
const { data } = await joinLeagueCycle({ userId: ..., cycleId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await joinLeagueCycle(dataConnect, joinLeagueCycleVars);

console.log(data.leagueMembership_insert);

// Or, you can use the `Promise` API.
joinLeagueCycle(joinLeagueCycleVars).then((response) => {
  const data = response.data;
  console.log(data.leagueMembership_insert);
});
```

### Using `JoinLeagueCycle`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, joinLeagueCycleRef, JoinLeagueCycleVariables } from '@bragasaude/dataconnect';

// The `JoinLeagueCycle` mutation requires an argument of type `JoinLeagueCycleVariables`:
const joinLeagueCycleVars: JoinLeagueCycleVariables = {
  userId: ..., 
  cycleId: ..., 
};

// Call the `joinLeagueCycleRef()` function to get a reference to the mutation.
const ref = joinLeagueCycleRef(joinLeagueCycleVars);
// Variables can be defined inline as well.
const ref = joinLeagueCycleRef({ userId: ..., cycleId: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = joinLeagueCycleRef(dataConnect, joinLeagueCycleVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.leagueMembership_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.leagueMembership_insert);
});
```

## UpdateLeagueMembershipXp
You can execute the `UpdateLeagueMembershipXp` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
updateLeagueMembershipXp(vars: UpdateLeagueMembershipXpVariables): MutationPromise<UpdateLeagueMembershipXpData, UpdateLeagueMembershipXpVariables>;

interface UpdateLeagueMembershipXpRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateLeagueMembershipXpVariables): MutationRef<UpdateLeagueMembershipXpData, UpdateLeagueMembershipXpVariables>;
}
export const updateLeagueMembershipXpRef: UpdateLeagueMembershipXpRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateLeagueMembershipXp(dc: DataConnect, vars: UpdateLeagueMembershipXpVariables): MutationPromise<UpdateLeagueMembershipXpData, UpdateLeagueMembershipXpVariables>;

interface UpdateLeagueMembershipXpRef {
  ...
  (dc: DataConnect, vars: UpdateLeagueMembershipXpVariables): MutationRef<UpdateLeagueMembershipXpData, UpdateLeagueMembershipXpVariables>;
}
export const updateLeagueMembershipXpRef: UpdateLeagueMembershipXpRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateLeagueMembershipXpRef:
```typescript
const name = updateLeagueMembershipXpRef.operationName;
console.log(name);
```

### Variables
The `UpdateLeagueMembershipXp` mutation requires an argument of type `UpdateLeagueMembershipXpVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateLeagueMembershipXpVariables {
  id: UUIDString;
  xpEarned: number;
}
```
### Return Type
Recall that executing the `UpdateLeagueMembershipXp` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateLeagueMembershipXpData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateLeagueMembershipXpData {
  leagueMembership_update?: LeagueMembership_Key | null;
}
```
### Using `UpdateLeagueMembershipXp`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateLeagueMembershipXp, UpdateLeagueMembershipXpVariables } from '@bragasaude/dataconnect';

// The `UpdateLeagueMembershipXp` mutation requires an argument of type `UpdateLeagueMembershipXpVariables`:
const updateLeagueMembershipXpVars: UpdateLeagueMembershipXpVariables = {
  id: ..., 
  xpEarned: ..., 
};

// Call the `updateLeagueMembershipXp()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateLeagueMembershipXp(updateLeagueMembershipXpVars);
// Variables can be defined inline as well.
const { data } = await updateLeagueMembershipXp({ id: ..., xpEarned: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateLeagueMembershipXp(dataConnect, updateLeagueMembershipXpVars);

console.log(data.leagueMembership_update);

// Or, you can use the `Promise` API.
updateLeagueMembershipXp(updateLeagueMembershipXpVars).then((response) => {
  const data = response.data;
  console.log(data.leagueMembership_update);
});
```

### Using `UpdateLeagueMembershipXp`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateLeagueMembershipXpRef, UpdateLeagueMembershipXpVariables } from '@bragasaude/dataconnect';

// The `UpdateLeagueMembershipXp` mutation requires an argument of type `UpdateLeagueMembershipXpVariables`:
const updateLeagueMembershipXpVars: UpdateLeagueMembershipXpVariables = {
  id: ..., 
  xpEarned: ..., 
};

// Call the `updateLeagueMembershipXpRef()` function to get a reference to the mutation.
const ref = updateLeagueMembershipXpRef(updateLeagueMembershipXpVars);
// Variables can be defined inline as well.
const ref = updateLeagueMembershipXpRef({ id: ..., xpEarned: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateLeagueMembershipXpRef(dataConnect, updateLeagueMembershipXpVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.leagueMembership_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.leagueMembership_update);
});
```

## UpdateLeagueMembershipOutcome
You can execute the `UpdateLeagueMembershipOutcome` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
updateLeagueMembershipOutcome(vars: UpdateLeagueMembershipOutcomeVariables): MutationPromise<UpdateLeagueMembershipOutcomeData, UpdateLeagueMembershipOutcomeVariables>;

interface UpdateLeagueMembershipOutcomeRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateLeagueMembershipOutcomeVariables): MutationRef<UpdateLeagueMembershipOutcomeData, UpdateLeagueMembershipOutcomeVariables>;
}
export const updateLeagueMembershipOutcomeRef: UpdateLeagueMembershipOutcomeRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateLeagueMembershipOutcome(dc: DataConnect, vars: UpdateLeagueMembershipOutcomeVariables): MutationPromise<UpdateLeagueMembershipOutcomeData, UpdateLeagueMembershipOutcomeVariables>;

interface UpdateLeagueMembershipOutcomeRef {
  ...
  (dc: DataConnect, vars: UpdateLeagueMembershipOutcomeVariables): MutationRef<UpdateLeagueMembershipOutcomeData, UpdateLeagueMembershipOutcomeVariables>;
}
export const updateLeagueMembershipOutcomeRef: UpdateLeagueMembershipOutcomeRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateLeagueMembershipOutcomeRef:
```typescript
const name = updateLeagueMembershipOutcomeRef.operationName;
console.log(name);
```

### Variables
The `UpdateLeagueMembershipOutcome` mutation requires an argument of type `UpdateLeagueMembershipOutcomeVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateLeagueMembershipOutcomeVariables {
  membershipId: UUIDString;
  rankAtClose: number;
  outcome: string;
}
```
### Return Type
Recall that executing the `UpdateLeagueMembershipOutcome` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateLeagueMembershipOutcomeData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateLeagueMembershipOutcomeData {
  leagueMembership_update?: LeagueMembership_Key | null;
}
```
### Using `UpdateLeagueMembershipOutcome`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateLeagueMembershipOutcome, UpdateLeagueMembershipOutcomeVariables } from '@bragasaude/dataconnect';

// The `UpdateLeagueMembershipOutcome` mutation requires an argument of type `UpdateLeagueMembershipOutcomeVariables`:
const updateLeagueMembershipOutcomeVars: UpdateLeagueMembershipOutcomeVariables = {
  membershipId: ..., 
  rankAtClose: ..., 
  outcome: ..., 
};

// Call the `updateLeagueMembershipOutcome()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateLeagueMembershipOutcome(updateLeagueMembershipOutcomeVars);
// Variables can be defined inline as well.
const { data } = await updateLeagueMembershipOutcome({ membershipId: ..., rankAtClose: ..., outcome: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateLeagueMembershipOutcome(dataConnect, updateLeagueMembershipOutcomeVars);

console.log(data.leagueMembership_update);

// Or, you can use the `Promise` API.
updateLeagueMembershipOutcome(updateLeagueMembershipOutcomeVars).then((response) => {
  const data = response.data;
  console.log(data.leagueMembership_update);
});
```

### Using `UpdateLeagueMembershipOutcome`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateLeagueMembershipOutcomeRef, UpdateLeagueMembershipOutcomeVariables } from '@bragasaude/dataconnect';

// The `UpdateLeagueMembershipOutcome` mutation requires an argument of type `UpdateLeagueMembershipOutcomeVariables`:
const updateLeagueMembershipOutcomeVars: UpdateLeagueMembershipOutcomeVariables = {
  membershipId: ..., 
  rankAtClose: ..., 
  outcome: ..., 
};

// Call the `updateLeagueMembershipOutcomeRef()` function to get a reference to the mutation.
const ref = updateLeagueMembershipOutcomeRef(updateLeagueMembershipOutcomeVars);
// Variables can be defined inline as well.
const ref = updateLeagueMembershipOutcomeRef({ membershipId: ..., rankAtClose: ..., outcome: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateLeagueMembershipOutcomeRef(dataConnect, updateLeagueMembershipOutcomeVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.leagueMembership_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.leagueMembership_update);
});
```

## CloseLeagueCycle
You can execute the `CloseLeagueCycle` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
closeLeagueCycle(vars: CloseLeagueCycleVariables): MutationPromise<CloseLeagueCycleData, CloseLeagueCycleVariables>;

interface CloseLeagueCycleRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CloseLeagueCycleVariables): MutationRef<CloseLeagueCycleData, CloseLeagueCycleVariables>;
}
export const closeLeagueCycleRef: CloseLeagueCycleRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
closeLeagueCycle(dc: DataConnect, vars: CloseLeagueCycleVariables): MutationPromise<CloseLeagueCycleData, CloseLeagueCycleVariables>;

interface CloseLeagueCycleRef {
  ...
  (dc: DataConnect, vars: CloseLeagueCycleVariables): MutationRef<CloseLeagueCycleData, CloseLeagueCycleVariables>;
}
export const closeLeagueCycleRef: CloseLeagueCycleRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the closeLeagueCycleRef:
```typescript
const name = closeLeagueCycleRef.operationName;
console.log(name);
```

### Variables
The `CloseLeagueCycle` mutation requires an argument of type `CloseLeagueCycleVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CloseLeagueCycleVariables {
  cycleId: UUIDString;
}
```
### Return Type
Recall that executing the `CloseLeagueCycle` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CloseLeagueCycleData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CloseLeagueCycleData {
  leagueCycle_update?: LeagueCycle_Key | null;
}
```
### Using `CloseLeagueCycle`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, closeLeagueCycle, CloseLeagueCycleVariables } from '@bragasaude/dataconnect';

// The `CloseLeagueCycle` mutation requires an argument of type `CloseLeagueCycleVariables`:
const closeLeagueCycleVars: CloseLeagueCycleVariables = {
  cycleId: ..., 
};

// Call the `closeLeagueCycle()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await closeLeagueCycle(closeLeagueCycleVars);
// Variables can be defined inline as well.
const { data } = await closeLeagueCycle({ cycleId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await closeLeagueCycle(dataConnect, closeLeagueCycleVars);

console.log(data.leagueCycle_update);

// Or, you can use the `Promise` API.
closeLeagueCycle(closeLeagueCycleVars).then((response) => {
  const data = response.data;
  console.log(data.leagueCycle_update);
});
```

### Using `CloseLeagueCycle`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, closeLeagueCycleRef, CloseLeagueCycleVariables } from '@bragasaude/dataconnect';

// The `CloseLeagueCycle` mutation requires an argument of type `CloseLeagueCycleVariables`:
const closeLeagueCycleVars: CloseLeagueCycleVariables = {
  cycleId: ..., 
};

// Call the `closeLeagueCycleRef()` function to get a reference to the mutation.
const ref = closeLeagueCycleRef(closeLeagueCycleVars);
// Variables can be defined inline as well.
const ref = closeLeagueCycleRef({ cycleId: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = closeLeagueCycleRef(dataConnect, closeLeagueCycleVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.leagueCycle_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.leagueCycle_update);
});
```

## MarkCycleAsError
You can execute the `MarkCycleAsError` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
markCycleAsError(vars: MarkCycleAsErrorVariables): MutationPromise<MarkCycleAsErrorData, MarkCycleAsErrorVariables>;

interface MarkCycleAsErrorRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: MarkCycleAsErrorVariables): MutationRef<MarkCycleAsErrorData, MarkCycleAsErrorVariables>;
}
export const markCycleAsErrorRef: MarkCycleAsErrorRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
markCycleAsError(dc: DataConnect, vars: MarkCycleAsErrorVariables): MutationPromise<MarkCycleAsErrorData, MarkCycleAsErrorVariables>;

interface MarkCycleAsErrorRef {
  ...
  (dc: DataConnect, vars: MarkCycleAsErrorVariables): MutationRef<MarkCycleAsErrorData, MarkCycleAsErrorVariables>;
}
export const markCycleAsErrorRef: MarkCycleAsErrorRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the markCycleAsErrorRef:
```typescript
const name = markCycleAsErrorRef.operationName;
console.log(name);
```

### Variables
The `MarkCycleAsError` mutation requires an argument of type `MarkCycleAsErrorVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface MarkCycleAsErrorVariables {
  cycleId: UUIDString;
}
```
### Return Type
Recall that executing the `MarkCycleAsError` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `MarkCycleAsErrorData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface MarkCycleAsErrorData {
  leagueCycle_update?: LeagueCycle_Key | null;
}
```
### Using `MarkCycleAsError`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, markCycleAsError, MarkCycleAsErrorVariables } from '@bragasaude/dataconnect';

// The `MarkCycleAsError` mutation requires an argument of type `MarkCycleAsErrorVariables`:
const markCycleAsErrorVars: MarkCycleAsErrorVariables = {
  cycleId: ..., 
};

// Call the `markCycleAsError()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await markCycleAsError(markCycleAsErrorVars);
// Variables can be defined inline as well.
const { data } = await markCycleAsError({ cycleId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await markCycleAsError(dataConnect, markCycleAsErrorVars);

console.log(data.leagueCycle_update);

// Or, you can use the `Promise` API.
markCycleAsError(markCycleAsErrorVars).then((response) => {
  const data = response.data;
  console.log(data.leagueCycle_update);
});
```

### Using `MarkCycleAsError`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, markCycleAsErrorRef, MarkCycleAsErrorVariables } from '@bragasaude/dataconnect';

// The `MarkCycleAsError` mutation requires an argument of type `MarkCycleAsErrorVariables`:
const markCycleAsErrorVars: MarkCycleAsErrorVariables = {
  cycleId: ..., 
};

// Call the `markCycleAsErrorRef()` function to get a reference to the mutation.
const ref = markCycleAsErrorRef(markCycleAsErrorVars);
// Variables can be defined inline as well.
const ref = markCycleAsErrorRef({ cycleId: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = markCycleAsErrorRef(dataConnect, markCycleAsErrorVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.leagueCycle_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.leagueCycle_update);
});
```

## IncrementUserXp
You can execute the `IncrementUserXp` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
incrementUserXp(vars: IncrementUserXpVariables): MutationPromise<IncrementUserXpData, IncrementUserXpVariables>;

interface IncrementUserXpRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: IncrementUserXpVariables): MutationRef<IncrementUserXpData, IncrementUserXpVariables>;
}
export const incrementUserXpRef: IncrementUserXpRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
incrementUserXp(dc: DataConnect, vars: IncrementUserXpVariables): MutationPromise<IncrementUserXpData, IncrementUserXpVariables>;

interface IncrementUserXpRef {
  ...
  (dc: DataConnect, vars: IncrementUserXpVariables): MutationRef<IncrementUserXpData, IncrementUserXpVariables>;
}
export const incrementUserXpRef: IncrementUserXpRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the incrementUserXpRef:
```typescript
const name = incrementUserXpRef.operationName;
console.log(name);
```

### Variables
The `IncrementUserXp` mutation requires an argument of type `IncrementUserXpVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface IncrementUserXpVariables {
  userId: string;
  xpAmount: number;
}
```
### Return Type
Recall that executing the `IncrementUserXp` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `IncrementUserXpData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface IncrementUserXpData {
  profile_update?: Profile_Key | null;
}
```
### Using `IncrementUserXp`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, incrementUserXp, IncrementUserXpVariables } from '@bragasaude/dataconnect';

// The `IncrementUserXp` mutation requires an argument of type `IncrementUserXpVariables`:
const incrementUserXpVars: IncrementUserXpVariables = {
  userId: ..., 
  xpAmount: ..., 
};

// Call the `incrementUserXp()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await incrementUserXp(incrementUserXpVars);
// Variables can be defined inline as well.
const { data } = await incrementUserXp({ userId: ..., xpAmount: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await incrementUserXp(dataConnect, incrementUserXpVars);

console.log(data.profile_update);

// Or, you can use the `Promise` API.
incrementUserXp(incrementUserXpVars).then((response) => {
  const data = response.data;
  console.log(data.profile_update);
});
```

### Using `IncrementUserXp`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, incrementUserXpRef, IncrementUserXpVariables } from '@bragasaude/dataconnect';

// The `IncrementUserXp` mutation requires an argument of type `IncrementUserXpVariables`:
const incrementUserXpVars: IncrementUserXpVariables = {
  userId: ..., 
  xpAmount: ..., 
};

// Call the `incrementUserXpRef()` function to get a reference to the mutation.
const ref = incrementUserXpRef(incrementUserXpVars);
// Variables can be defined inline as well.
const ref = incrementUserXpRef({ userId: ..., xpAmount: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = incrementUserXpRef(dataConnect, incrementUserXpVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.profile_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.profile_update);
});
```

## CreateSocialPost
You can execute the `CreateSocialPost` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
createSocialPost(vars: CreateSocialPostVariables): MutationPromise<CreateSocialPostData, CreateSocialPostVariables>;

interface CreateSocialPostRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateSocialPostVariables): MutationRef<CreateSocialPostData, CreateSocialPostVariables>;
}
export const createSocialPostRef: CreateSocialPostRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createSocialPost(dc: DataConnect, vars: CreateSocialPostVariables): MutationPromise<CreateSocialPostData, CreateSocialPostVariables>;

interface CreateSocialPostRef {
  ...
  (dc: DataConnect, vars: CreateSocialPostVariables): MutationRef<CreateSocialPostData, CreateSocialPostVariables>;
}
export const createSocialPostRef: CreateSocialPostRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createSocialPostRef:
```typescript
const name = createSocialPostRef.operationName;
console.log(name);
```

### Variables
The `CreateSocialPost` mutation requires an argument of type `CreateSocialPostVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateSocialPostVariables {
  userId: string;
  postType: string;
  title: string;
  description?: string | null;
  relatedMilestoneId?: UUIDString | null;
  createdAt: TimestampString;
}
```
### Return Type
Recall that executing the `CreateSocialPost` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateSocialPostData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateSocialPostData {
  socialPost_insert: SocialPost_Key;
}
```
### Using `CreateSocialPost`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createSocialPost, CreateSocialPostVariables } from '@bragasaude/dataconnect';

// The `CreateSocialPost` mutation requires an argument of type `CreateSocialPostVariables`:
const createSocialPostVars: CreateSocialPostVariables = {
  userId: ..., 
  postType: ..., 
  title: ..., 
  description: ..., // optional
  relatedMilestoneId: ..., // optional
  createdAt: ..., 
};

// Call the `createSocialPost()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createSocialPost(createSocialPostVars);
// Variables can be defined inline as well.
const { data } = await createSocialPost({ userId: ..., postType: ..., title: ..., description: ..., relatedMilestoneId: ..., createdAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createSocialPost(dataConnect, createSocialPostVars);

console.log(data.socialPost_insert);

// Or, you can use the `Promise` API.
createSocialPost(createSocialPostVars).then((response) => {
  const data = response.data;
  console.log(data.socialPost_insert);
});
```

### Using `CreateSocialPost`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createSocialPostRef, CreateSocialPostVariables } from '@bragasaude/dataconnect';

// The `CreateSocialPost` mutation requires an argument of type `CreateSocialPostVariables`:
const createSocialPostVars: CreateSocialPostVariables = {
  userId: ..., 
  postType: ..., 
  title: ..., 
  description: ..., // optional
  relatedMilestoneId: ..., // optional
  createdAt: ..., 
};

// Call the `createSocialPostRef()` function to get a reference to the mutation.
const ref = createSocialPostRef(createSocialPostVars);
// Variables can be defined inline as well.
const ref = createSocialPostRef({ userId: ..., postType: ..., title: ..., description: ..., relatedMilestoneId: ..., createdAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createSocialPostRef(dataConnect, createSocialPostVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.socialPost_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.socialPost_insert);
});
```

## ReactToPost
You can execute the `ReactToPost` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
reactToPost(vars: ReactToPostVariables): MutationPromise<ReactToPostData, ReactToPostVariables>;

interface ReactToPostRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ReactToPostVariables): MutationRef<ReactToPostData, ReactToPostVariables>;
}
export const reactToPostRef: ReactToPostRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
reactToPost(dc: DataConnect, vars: ReactToPostVariables): MutationPromise<ReactToPostData, ReactToPostVariables>;

interface ReactToPostRef {
  ...
  (dc: DataConnect, vars: ReactToPostVariables): MutationRef<ReactToPostData, ReactToPostVariables>;
}
export const reactToPostRef: ReactToPostRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the reactToPostRef:
```typescript
const name = reactToPostRef.operationName;
console.log(name);
```

### Variables
The `ReactToPost` mutation requires an argument of type `ReactToPostVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ReactToPostVariables {
  postId: UUIDString;
  userId: string;
  reactionType: string;
  createdAt: TimestampString;
}
```
### Return Type
Recall that executing the `ReactToPost` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ReactToPostData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ReactToPostData {
  postReaction_insert: PostReaction_Key;
}
```
### Using `ReactToPost`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, reactToPost, ReactToPostVariables } from '@bragasaude/dataconnect';

// The `ReactToPost` mutation requires an argument of type `ReactToPostVariables`:
const reactToPostVars: ReactToPostVariables = {
  postId: ..., 
  userId: ..., 
  reactionType: ..., 
  createdAt: ..., 
};

// Call the `reactToPost()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await reactToPost(reactToPostVars);
// Variables can be defined inline as well.
const { data } = await reactToPost({ postId: ..., userId: ..., reactionType: ..., createdAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await reactToPost(dataConnect, reactToPostVars);

console.log(data.postReaction_insert);

// Or, you can use the `Promise` API.
reactToPost(reactToPostVars).then((response) => {
  const data = response.data;
  console.log(data.postReaction_insert);
});
```

### Using `ReactToPost`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, reactToPostRef, ReactToPostVariables } from '@bragasaude/dataconnect';

// The `ReactToPost` mutation requires an argument of type `ReactToPostVariables`:
const reactToPostVars: ReactToPostVariables = {
  postId: ..., 
  userId: ..., 
  reactionType: ..., 
  createdAt: ..., 
};

// Call the `reactToPostRef()` function to get a reference to the mutation.
const ref = reactToPostRef(reactToPostVars);
// Variables can be defined inline as well.
const ref = reactToPostRef({ postId: ..., userId: ..., reactionType: ..., createdAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = reactToPostRef(dataConnect, reactToPostVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.postReaction_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.postReaction_insert);
});
```

## RemovePostReaction
You can execute the `RemovePostReaction` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
removePostReaction(vars: RemovePostReactionVariables): MutationPromise<RemovePostReactionData, RemovePostReactionVariables>;

interface RemovePostReactionRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: RemovePostReactionVariables): MutationRef<RemovePostReactionData, RemovePostReactionVariables>;
}
export const removePostReactionRef: RemovePostReactionRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
removePostReaction(dc: DataConnect, vars: RemovePostReactionVariables): MutationPromise<RemovePostReactionData, RemovePostReactionVariables>;

interface RemovePostReactionRef {
  ...
  (dc: DataConnect, vars: RemovePostReactionVariables): MutationRef<RemovePostReactionData, RemovePostReactionVariables>;
}
export const removePostReactionRef: RemovePostReactionRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the removePostReactionRef:
```typescript
const name = removePostReactionRef.operationName;
console.log(name);
```

### Variables
The `RemovePostReaction` mutation requires an argument of type `RemovePostReactionVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface RemovePostReactionVariables {
  postId: UUIDString;
  userId: string;
}
```
### Return Type
Recall that executing the `RemovePostReaction` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `RemovePostReactionData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface RemovePostReactionData {
  postReaction_deleteMany: number;
}
```
### Using `RemovePostReaction`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, removePostReaction, RemovePostReactionVariables } from '@bragasaude/dataconnect';

// The `RemovePostReaction` mutation requires an argument of type `RemovePostReactionVariables`:
const removePostReactionVars: RemovePostReactionVariables = {
  postId: ..., 
  userId: ..., 
};

// Call the `removePostReaction()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await removePostReaction(removePostReactionVars);
// Variables can be defined inline as well.
const { data } = await removePostReaction({ postId: ..., userId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await removePostReaction(dataConnect, removePostReactionVars);

console.log(data.postReaction_deleteMany);

// Or, you can use the `Promise` API.
removePostReaction(removePostReactionVars).then((response) => {
  const data = response.data;
  console.log(data.postReaction_deleteMany);
});
```

### Using `RemovePostReaction`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, removePostReactionRef, RemovePostReactionVariables } from '@bragasaude/dataconnect';

// The `RemovePostReaction` mutation requires an argument of type `RemovePostReactionVariables`:
const removePostReactionVars: RemovePostReactionVariables = {
  postId: ..., 
  userId: ..., 
};

// Call the `removePostReactionRef()` function to get a reference to the mutation.
const ref = removePostReactionRef(removePostReactionVars);
// Variables can be defined inline as well.
const ref = removePostReactionRef({ postId: ..., userId: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = removePostReactionRef(dataConnect, removePostReactionVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.postReaction_deleteMany);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.postReaction_deleteMany);
});
```

## CreateFamilyBinding
You can execute the `CreateFamilyBinding` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
createFamilyBinding(vars: CreateFamilyBindingVariables): MutationPromise<CreateFamilyBindingData, CreateFamilyBindingVariables>;

interface CreateFamilyBindingRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateFamilyBindingVariables): MutationRef<CreateFamilyBindingData, CreateFamilyBindingVariables>;
}
export const createFamilyBindingRef: CreateFamilyBindingRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createFamilyBinding(dc: DataConnect, vars: CreateFamilyBindingVariables): MutationPromise<CreateFamilyBindingData, CreateFamilyBindingVariables>;

interface CreateFamilyBindingRef {
  ...
  (dc: DataConnect, vars: CreateFamilyBindingVariables): MutationRef<CreateFamilyBindingData, CreateFamilyBindingVariables>;
}
export const createFamilyBindingRef: CreateFamilyBindingRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createFamilyBindingRef:
```typescript
const name = createFamilyBindingRef.operationName;
console.log(name);
```

### Variables
The `CreateFamilyBinding` mutation requires an argument of type `CreateFamilyBindingVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateFamilyBindingVariables {
  patientId: string;
  caregiverName: string;
  caregiverRelation: string;
  connectionCode: string;
  createdAt: TimestampString;
  expiresAt: TimestampString;
}
```
### Return Type
Recall that executing the `CreateFamilyBinding` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateFamilyBindingData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateFamilyBindingData {
  familyBinding_insert: FamilyBinding_Key;
}
```
### Using `CreateFamilyBinding`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createFamilyBinding, CreateFamilyBindingVariables } from '@bragasaude/dataconnect';

// The `CreateFamilyBinding` mutation requires an argument of type `CreateFamilyBindingVariables`:
const createFamilyBindingVars: CreateFamilyBindingVariables = {
  patientId: ..., 
  caregiverName: ..., 
  caregiverRelation: ..., 
  connectionCode: ..., 
  createdAt: ..., 
  expiresAt: ..., 
};

// Call the `createFamilyBinding()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createFamilyBinding(createFamilyBindingVars);
// Variables can be defined inline as well.
const { data } = await createFamilyBinding({ patientId: ..., caregiverName: ..., caregiverRelation: ..., connectionCode: ..., createdAt: ..., expiresAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createFamilyBinding(dataConnect, createFamilyBindingVars);

console.log(data.familyBinding_insert);

// Or, you can use the `Promise` API.
createFamilyBinding(createFamilyBindingVars).then((response) => {
  const data = response.data;
  console.log(data.familyBinding_insert);
});
```

### Using `CreateFamilyBinding`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createFamilyBindingRef, CreateFamilyBindingVariables } from '@bragasaude/dataconnect';

// The `CreateFamilyBinding` mutation requires an argument of type `CreateFamilyBindingVariables`:
const createFamilyBindingVars: CreateFamilyBindingVariables = {
  patientId: ..., 
  caregiverName: ..., 
  caregiverRelation: ..., 
  connectionCode: ..., 
  createdAt: ..., 
  expiresAt: ..., 
};

// Call the `createFamilyBindingRef()` function to get a reference to the mutation.
const ref = createFamilyBindingRef(createFamilyBindingVars);
// Variables can be defined inline as well.
const ref = createFamilyBindingRef({ patientId: ..., caregiverName: ..., caregiverRelation: ..., connectionCode: ..., createdAt: ..., expiresAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createFamilyBindingRef(dataConnect, createFamilyBindingVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.familyBinding_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.familyBinding_insert);
});
```

## AcceptFamilyBinding
You can execute the `AcceptFamilyBinding` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
acceptFamilyBinding(vars: AcceptFamilyBindingVariables): MutationPromise<AcceptFamilyBindingData, AcceptFamilyBindingVariables>;

interface AcceptFamilyBindingRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AcceptFamilyBindingVariables): MutationRef<AcceptFamilyBindingData, AcceptFamilyBindingVariables>;
}
export const acceptFamilyBindingRef: AcceptFamilyBindingRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
acceptFamilyBinding(dc: DataConnect, vars: AcceptFamilyBindingVariables): MutationPromise<AcceptFamilyBindingData, AcceptFamilyBindingVariables>;

interface AcceptFamilyBindingRef {
  ...
  (dc: DataConnect, vars: AcceptFamilyBindingVariables): MutationRef<AcceptFamilyBindingData, AcceptFamilyBindingVariables>;
}
export const acceptFamilyBindingRef: AcceptFamilyBindingRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the acceptFamilyBindingRef:
```typescript
const name = acceptFamilyBindingRef.operationName;
console.log(name);
```

### Variables
The `AcceptFamilyBinding` mutation requires an argument of type `AcceptFamilyBindingVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AcceptFamilyBindingVariables {
  code: string;
  caregiverUserId: string;
  caregiverName: string;
  caregiverRelation: string;
  now: TimestampString;
}
```
### Return Type
Recall that executing the `AcceptFamilyBinding` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AcceptFamilyBindingData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AcceptFamilyBindingData {
  familyBinding_updateMany: number;
}
```
### Using `AcceptFamilyBinding`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, acceptFamilyBinding, AcceptFamilyBindingVariables } from '@bragasaude/dataconnect';

// The `AcceptFamilyBinding` mutation requires an argument of type `AcceptFamilyBindingVariables`:
const acceptFamilyBindingVars: AcceptFamilyBindingVariables = {
  code: ..., 
  caregiverUserId: ..., 
  caregiverName: ..., 
  caregiverRelation: ..., 
  now: ..., 
};

// Call the `acceptFamilyBinding()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await acceptFamilyBinding(acceptFamilyBindingVars);
// Variables can be defined inline as well.
const { data } = await acceptFamilyBinding({ code: ..., caregiverUserId: ..., caregiverName: ..., caregiverRelation: ..., now: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await acceptFamilyBinding(dataConnect, acceptFamilyBindingVars);

console.log(data.familyBinding_updateMany);

// Or, you can use the `Promise` API.
acceptFamilyBinding(acceptFamilyBindingVars).then((response) => {
  const data = response.data;
  console.log(data.familyBinding_updateMany);
});
```

### Using `AcceptFamilyBinding`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, acceptFamilyBindingRef, AcceptFamilyBindingVariables } from '@bragasaude/dataconnect';

// The `AcceptFamilyBinding` mutation requires an argument of type `AcceptFamilyBindingVariables`:
const acceptFamilyBindingVars: AcceptFamilyBindingVariables = {
  code: ..., 
  caregiverUserId: ..., 
  caregiverName: ..., 
  caregiverRelation: ..., 
  now: ..., 
};

// Call the `acceptFamilyBindingRef()` function to get a reference to the mutation.
const ref = acceptFamilyBindingRef(acceptFamilyBindingVars);
// Variables can be defined inline as well.
const ref = acceptFamilyBindingRef({ code: ..., caregiverUserId: ..., caregiverName: ..., caregiverRelation: ..., now: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = acceptFamilyBindingRef(dataConnect, acceptFamilyBindingVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.familyBinding_updateMany);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.familyBinding_updateMany);
});
```

## RevokeFamilyBinding
You can execute the `RevokeFamilyBinding` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
revokeFamilyBinding(vars: RevokeFamilyBindingVariables): MutationPromise<RevokeFamilyBindingData, RevokeFamilyBindingVariables>;

interface RevokeFamilyBindingRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: RevokeFamilyBindingVariables): MutationRef<RevokeFamilyBindingData, RevokeFamilyBindingVariables>;
}
export const revokeFamilyBindingRef: RevokeFamilyBindingRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
revokeFamilyBinding(dc: DataConnect, vars: RevokeFamilyBindingVariables): MutationPromise<RevokeFamilyBindingData, RevokeFamilyBindingVariables>;

interface RevokeFamilyBindingRef {
  ...
  (dc: DataConnect, vars: RevokeFamilyBindingVariables): MutationRef<RevokeFamilyBindingData, RevokeFamilyBindingVariables>;
}
export const revokeFamilyBindingRef: RevokeFamilyBindingRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the revokeFamilyBindingRef:
```typescript
const name = revokeFamilyBindingRef.operationName;
console.log(name);
```

### Variables
The `RevokeFamilyBinding` mutation requires an argument of type `RevokeFamilyBindingVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface RevokeFamilyBindingVariables {
  bindingId: UUIDString;
  patientId: string;
}
```
### Return Type
Recall that executing the `RevokeFamilyBinding` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `RevokeFamilyBindingData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface RevokeFamilyBindingData {
  familyBinding_update?: FamilyBinding_Key | null;
}
```
### Using `RevokeFamilyBinding`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, revokeFamilyBinding, RevokeFamilyBindingVariables } from '@bragasaude/dataconnect';

// The `RevokeFamilyBinding` mutation requires an argument of type `RevokeFamilyBindingVariables`:
const revokeFamilyBindingVars: RevokeFamilyBindingVariables = {
  bindingId: ..., 
  patientId: ..., 
};

// Call the `revokeFamilyBinding()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await revokeFamilyBinding(revokeFamilyBindingVars);
// Variables can be defined inline as well.
const { data } = await revokeFamilyBinding({ bindingId: ..., patientId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await revokeFamilyBinding(dataConnect, revokeFamilyBindingVars);

console.log(data.familyBinding_update);

// Or, you can use the `Promise` API.
revokeFamilyBinding(revokeFamilyBindingVars).then((response) => {
  const data = response.data;
  console.log(data.familyBinding_update);
});
```

### Using `RevokeFamilyBinding`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, revokeFamilyBindingRef, RevokeFamilyBindingVariables } from '@bragasaude/dataconnect';

// The `RevokeFamilyBinding` mutation requires an argument of type `RevokeFamilyBindingVariables`:
const revokeFamilyBindingVars: RevokeFamilyBindingVariables = {
  bindingId: ..., 
  patientId: ..., 
};

// Call the `revokeFamilyBindingRef()` function to get a reference to the mutation.
const ref = revokeFamilyBindingRef(revokeFamilyBindingVars);
// Variables can be defined inline as well.
const ref = revokeFamilyBindingRef({ bindingId: ..., patientId: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = revokeFamilyBindingRef(dataConnect, revokeFamilyBindingVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.familyBinding_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.familyBinding_update);
});
```

## CreateFamilyMessage
You can execute the `CreateFamilyMessage` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
createFamilyMessage(vars: CreateFamilyMessageVariables): MutationPromise<CreateFamilyMessageData, CreateFamilyMessageVariables>;

interface CreateFamilyMessageRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateFamilyMessageVariables): MutationRef<CreateFamilyMessageData, CreateFamilyMessageVariables>;
}
export const createFamilyMessageRef: CreateFamilyMessageRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createFamilyMessage(dc: DataConnect, vars: CreateFamilyMessageVariables): MutationPromise<CreateFamilyMessageData, CreateFamilyMessageVariables>;

interface CreateFamilyMessageRef {
  ...
  (dc: DataConnect, vars: CreateFamilyMessageVariables): MutationRef<CreateFamilyMessageData, CreateFamilyMessageVariables>;
}
export const createFamilyMessageRef: CreateFamilyMessageRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createFamilyMessageRef:
```typescript
const name = createFamilyMessageRef.operationName;
console.log(name);
```

### Variables
The `CreateFamilyMessage` mutation requires an argument of type `CreateFamilyMessageVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateFamilyMessageVariables {
  patientId: string;
  senderName: string;
  messageText: string;
  iconType: string;
}
```
### Return Type
Recall that executing the `CreateFamilyMessage` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateFamilyMessageData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateFamilyMessageData {
  familyMessage_insert: FamilyMessage_Key;
}
```
### Using `CreateFamilyMessage`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createFamilyMessage, CreateFamilyMessageVariables } from '@bragasaude/dataconnect';

// The `CreateFamilyMessage` mutation requires an argument of type `CreateFamilyMessageVariables`:
const createFamilyMessageVars: CreateFamilyMessageVariables = {
  patientId: ..., 
  senderName: ..., 
  messageText: ..., 
  iconType: ..., 
};

// Call the `createFamilyMessage()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createFamilyMessage(createFamilyMessageVars);
// Variables can be defined inline as well.
const { data } = await createFamilyMessage({ patientId: ..., senderName: ..., messageText: ..., iconType: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createFamilyMessage(dataConnect, createFamilyMessageVars);

console.log(data.familyMessage_insert);

// Or, you can use the `Promise` API.
createFamilyMessage(createFamilyMessageVars).then((response) => {
  const data = response.data;
  console.log(data.familyMessage_insert);
});
```

### Using `CreateFamilyMessage`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createFamilyMessageRef, CreateFamilyMessageVariables } from '@bragasaude/dataconnect';

// The `CreateFamilyMessage` mutation requires an argument of type `CreateFamilyMessageVariables`:
const createFamilyMessageVars: CreateFamilyMessageVariables = {
  patientId: ..., 
  senderName: ..., 
  messageText: ..., 
  iconType: ..., 
};

// Call the `createFamilyMessageRef()` function to get a reference to the mutation.
const ref = createFamilyMessageRef(createFamilyMessageVars);
// Variables can be defined inline as well.
const ref = createFamilyMessageRef({ patientId: ..., senderName: ..., messageText: ..., iconType: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createFamilyMessageRef(dataConnect, createFamilyMessageVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.familyMessage_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.familyMessage_insert);
});
```

## MarkFamilyMessageAsRead
You can execute the `MarkFamilyMessageAsRead` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
markFamilyMessageAsRead(vars: MarkFamilyMessageAsReadVariables): MutationPromise<MarkFamilyMessageAsReadData, MarkFamilyMessageAsReadVariables>;

interface MarkFamilyMessageAsReadRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: MarkFamilyMessageAsReadVariables): MutationRef<MarkFamilyMessageAsReadData, MarkFamilyMessageAsReadVariables>;
}
export const markFamilyMessageAsReadRef: MarkFamilyMessageAsReadRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
markFamilyMessageAsRead(dc: DataConnect, vars: MarkFamilyMessageAsReadVariables): MutationPromise<MarkFamilyMessageAsReadData, MarkFamilyMessageAsReadVariables>;

interface MarkFamilyMessageAsReadRef {
  ...
  (dc: DataConnect, vars: MarkFamilyMessageAsReadVariables): MutationRef<MarkFamilyMessageAsReadData, MarkFamilyMessageAsReadVariables>;
}
export const markFamilyMessageAsReadRef: MarkFamilyMessageAsReadRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the markFamilyMessageAsReadRef:
```typescript
const name = markFamilyMessageAsReadRef.operationName;
console.log(name);
```

### Variables
The `MarkFamilyMessageAsRead` mutation requires an argument of type `MarkFamilyMessageAsReadVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface MarkFamilyMessageAsReadVariables {
  messageId: UUIDString;
  patientId: string;
}
```
### Return Type
Recall that executing the `MarkFamilyMessageAsRead` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `MarkFamilyMessageAsReadData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface MarkFamilyMessageAsReadData {
  familyMessage_updateMany: number;
}
```
### Using `MarkFamilyMessageAsRead`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, markFamilyMessageAsRead, MarkFamilyMessageAsReadVariables } from '@bragasaude/dataconnect';

// The `MarkFamilyMessageAsRead` mutation requires an argument of type `MarkFamilyMessageAsReadVariables`:
const markFamilyMessageAsReadVars: MarkFamilyMessageAsReadVariables = {
  messageId: ..., 
  patientId: ..., 
};

// Call the `markFamilyMessageAsRead()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await markFamilyMessageAsRead(markFamilyMessageAsReadVars);
// Variables can be defined inline as well.
const { data } = await markFamilyMessageAsRead({ messageId: ..., patientId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await markFamilyMessageAsRead(dataConnect, markFamilyMessageAsReadVars);

console.log(data.familyMessage_updateMany);

// Or, you can use the `Promise` API.
markFamilyMessageAsRead(markFamilyMessageAsReadVars).then((response) => {
  const data = response.data;
  console.log(data.familyMessage_updateMany);
});
```

### Using `MarkFamilyMessageAsRead`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, markFamilyMessageAsReadRef, MarkFamilyMessageAsReadVariables } from '@bragasaude/dataconnect';

// The `MarkFamilyMessageAsRead` mutation requires an argument of type `MarkFamilyMessageAsReadVariables`:
const markFamilyMessageAsReadVars: MarkFamilyMessageAsReadVariables = {
  messageId: ..., 
  patientId: ..., 
};

// Call the `markFamilyMessageAsReadRef()` function to get a reference to the mutation.
const ref = markFamilyMessageAsReadRef(markFamilyMessageAsReadVars);
// Variables can be defined inline as well.
const ref = markFamilyMessageAsReadRef({ messageId: ..., patientId: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = markFamilyMessageAsReadRef(dataConnect, markFamilyMessageAsReadVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.familyMessage_updateMany);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.familyMessage_updateMany);
});
```

## DeleteUserFeedbacks
You can execute the `DeleteUserFeedbacks` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
deleteUserFeedbacks(vars: DeleteUserFeedbacksVariables): MutationPromise<DeleteUserFeedbacksData, DeleteUserFeedbacksVariables>;

interface DeleteUserFeedbacksRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteUserFeedbacksVariables): MutationRef<DeleteUserFeedbacksData, DeleteUserFeedbacksVariables>;
}
export const deleteUserFeedbacksRef: DeleteUserFeedbacksRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
deleteUserFeedbacks(dc: DataConnect, vars: DeleteUserFeedbacksVariables): MutationPromise<DeleteUserFeedbacksData, DeleteUserFeedbacksVariables>;

interface DeleteUserFeedbacksRef {
  ...
  (dc: DataConnect, vars: DeleteUserFeedbacksVariables): MutationRef<DeleteUserFeedbacksData, DeleteUserFeedbacksVariables>;
}
export const deleteUserFeedbacksRef: DeleteUserFeedbacksRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the deleteUserFeedbacksRef:
```typescript
const name = deleteUserFeedbacksRef.operationName;
console.log(name);
```

### Variables
The `DeleteUserFeedbacks` mutation requires an argument of type `DeleteUserFeedbacksVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface DeleteUserFeedbacksVariables {
  userId: string;
}
```
### Return Type
Recall that executing the `DeleteUserFeedbacks` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `DeleteUserFeedbacksData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface DeleteUserFeedbacksData {
  feedback_deleteMany: number;
}
```
### Using `DeleteUserFeedbacks`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, deleteUserFeedbacks, DeleteUserFeedbacksVariables } from '@bragasaude/dataconnect';

// The `DeleteUserFeedbacks` mutation requires an argument of type `DeleteUserFeedbacksVariables`:
const deleteUserFeedbacksVars: DeleteUserFeedbacksVariables = {
  userId: ..., 
};

// Call the `deleteUserFeedbacks()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await deleteUserFeedbacks(deleteUserFeedbacksVars);
// Variables can be defined inline as well.
const { data } = await deleteUserFeedbacks({ userId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await deleteUserFeedbacks(dataConnect, deleteUserFeedbacksVars);

console.log(data.feedback_deleteMany);

// Or, you can use the `Promise` API.
deleteUserFeedbacks(deleteUserFeedbacksVars).then((response) => {
  const data = response.data;
  console.log(data.feedback_deleteMany);
});
```

### Using `DeleteUserFeedbacks`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, deleteUserFeedbacksRef, DeleteUserFeedbacksVariables } from '@bragasaude/dataconnect';

// The `DeleteUserFeedbacks` mutation requires an argument of type `DeleteUserFeedbacksVariables`:
const deleteUserFeedbacksVars: DeleteUserFeedbacksVariables = {
  userId: ..., 
};

// Call the `deleteUserFeedbacksRef()` function to get a reference to the mutation.
const ref = deleteUserFeedbacksRef(deleteUserFeedbacksVars);
// Variables can be defined inline as well.
const ref = deleteUserFeedbacksRef({ userId: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = deleteUserFeedbacksRef(dataConnect, deleteUserFeedbacksVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.feedback_deleteMany);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.feedback_deleteMany);
});
```

## DeleteFamilyBindingsByUserId
You can execute the `DeleteFamilyBindingsByUserId` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
deleteFamilyBindingsByUserId(vars: DeleteFamilyBindingsByUserIdVariables): MutationPromise<DeleteFamilyBindingsByUserIdData, DeleteFamilyBindingsByUserIdVariables>;

interface DeleteFamilyBindingsByUserIdRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteFamilyBindingsByUserIdVariables): MutationRef<DeleteFamilyBindingsByUserIdData, DeleteFamilyBindingsByUserIdVariables>;
}
export const deleteFamilyBindingsByUserIdRef: DeleteFamilyBindingsByUserIdRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
deleteFamilyBindingsByUserId(dc: DataConnect, vars: DeleteFamilyBindingsByUserIdVariables): MutationPromise<DeleteFamilyBindingsByUserIdData, DeleteFamilyBindingsByUserIdVariables>;

interface DeleteFamilyBindingsByUserIdRef {
  ...
  (dc: DataConnect, vars: DeleteFamilyBindingsByUserIdVariables): MutationRef<DeleteFamilyBindingsByUserIdData, DeleteFamilyBindingsByUserIdVariables>;
}
export const deleteFamilyBindingsByUserIdRef: DeleteFamilyBindingsByUserIdRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the deleteFamilyBindingsByUserIdRef:
```typescript
const name = deleteFamilyBindingsByUserIdRef.operationName;
console.log(name);
```

### Variables
The `DeleteFamilyBindingsByUserId` mutation requires an argument of type `DeleteFamilyBindingsByUserIdVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface DeleteFamilyBindingsByUserIdVariables {
  userId: string;
}
```
### Return Type
Recall that executing the `DeleteFamilyBindingsByUserId` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `DeleteFamilyBindingsByUserIdData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface DeleteFamilyBindingsByUserIdData {
  familyBinding_deleteMany: number;
}
```
### Using `DeleteFamilyBindingsByUserId`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, deleteFamilyBindingsByUserId, DeleteFamilyBindingsByUserIdVariables } from '@bragasaude/dataconnect';

// The `DeleteFamilyBindingsByUserId` mutation requires an argument of type `DeleteFamilyBindingsByUserIdVariables`:
const deleteFamilyBindingsByUserIdVars: DeleteFamilyBindingsByUserIdVariables = {
  userId: ..., 
};

// Call the `deleteFamilyBindingsByUserId()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await deleteFamilyBindingsByUserId(deleteFamilyBindingsByUserIdVars);
// Variables can be defined inline as well.
const { data } = await deleteFamilyBindingsByUserId({ userId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await deleteFamilyBindingsByUserId(dataConnect, deleteFamilyBindingsByUserIdVars);

console.log(data.familyBinding_deleteMany);

// Or, you can use the `Promise` API.
deleteFamilyBindingsByUserId(deleteFamilyBindingsByUserIdVars).then((response) => {
  const data = response.data;
  console.log(data.familyBinding_deleteMany);
});
```

### Using `DeleteFamilyBindingsByUserId`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, deleteFamilyBindingsByUserIdRef, DeleteFamilyBindingsByUserIdVariables } from '@bragasaude/dataconnect';

// The `DeleteFamilyBindingsByUserId` mutation requires an argument of type `DeleteFamilyBindingsByUserIdVariables`:
const deleteFamilyBindingsByUserIdVars: DeleteFamilyBindingsByUserIdVariables = {
  userId: ..., 
};

// Call the `deleteFamilyBindingsByUserIdRef()` function to get a reference to the mutation.
const ref = deleteFamilyBindingsByUserIdRef(deleteFamilyBindingsByUserIdVars);
// Variables can be defined inline as well.
const ref = deleteFamilyBindingsByUserIdRef({ userId: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = deleteFamilyBindingsByUserIdRef(dataConnect, deleteFamilyBindingsByUserIdVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.familyBinding_deleteMany);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.familyBinding_deleteMany);
});
```

## DeleteProfile
You can execute the `DeleteProfile` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
deleteProfile(vars: DeleteProfileVariables): MutationPromise<DeleteProfileData, DeleteProfileVariables>;

interface DeleteProfileRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteProfileVariables): MutationRef<DeleteProfileData, DeleteProfileVariables>;
}
export const deleteProfileRef: DeleteProfileRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
deleteProfile(dc: DataConnect, vars: DeleteProfileVariables): MutationPromise<DeleteProfileData, DeleteProfileVariables>;

interface DeleteProfileRef {
  ...
  (dc: DataConnect, vars: DeleteProfileVariables): MutationRef<DeleteProfileData, DeleteProfileVariables>;
}
export const deleteProfileRef: DeleteProfileRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the deleteProfileRef:
```typescript
const name = deleteProfileRef.operationName;
console.log(name);
```

### Variables
The `DeleteProfile` mutation requires an argument of type `DeleteProfileVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface DeleteProfileVariables {
  userId: string;
}
```
### Return Type
Recall that executing the `DeleteProfile` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `DeleteProfileData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface DeleteProfileData {
  profile_delete?: Profile_Key | null;
}
```
### Using `DeleteProfile`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, deleteProfile, DeleteProfileVariables } from '@bragasaude/dataconnect';

// The `DeleteProfile` mutation requires an argument of type `DeleteProfileVariables`:
const deleteProfileVars: DeleteProfileVariables = {
  userId: ..., 
};

// Call the `deleteProfile()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await deleteProfile(deleteProfileVars);
// Variables can be defined inline as well.
const { data } = await deleteProfile({ userId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await deleteProfile(dataConnect, deleteProfileVars);

console.log(data.profile_delete);

// Or, you can use the `Promise` API.
deleteProfile(deleteProfileVars).then((response) => {
  const data = response.data;
  console.log(data.profile_delete);
});
```

### Using `DeleteProfile`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, deleteProfileRef, DeleteProfileVariables } from '@bragasaude/dataconnect';

// The `DeleteProfile` mutation requires an argument of type `DeleteProfileVariables`:
const deleteProfileVars: DeleteProfileVariables = {
  userId: ..., 
};

// Call the `deleteProfileRef()` function to get a reference to the mutation.
const ref = deleteProfileRef(deleteProfileVars);
// Variables can be defined inline as well.
const ref = deleteProfileRef({ userId: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = deleteProfileRef(dataConnect, deleteProfileVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.profile_delete);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.profile_delete);
});
```

## LogUserDeletion
You can execute the `LogUserDeletion` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-sdk/index.d.ts](./index.d.ts):
```typescript
logUserDeletion(vars: LogUserDeletionVariables): MutationPromise<LogUserDeletionData, LogUserDeletionVariables>;

interface LogUserDeletionRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: LogUserDeletionVariables): MutationRef<LogUserDeletionData, LogUserDeletionVariables>;
}
export const logUserDeletionRef: LogUserDeletionRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
logUserDeletion(dc: DataConnect, vars: LogUserDeletionVariables): MutationPromise<LogUserDeletionData, LogUserDeletionVariables>;

interface LogUserDeletionRef {
  ...
  (dc: DataConnect, vars: LogUserDeletionVariables): MutationRef<LogUserDeletionData, LogUserDeletionVariables>;
}
export const logUserDeletionRef: LogUserDeletionRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the logUserDeletionRef:
```typescript
const name = logUserDeletionRef.operationName;
console.log(name);
```

### Variables
The `LogUserDeletion` mutation requires an argument of type `LogUserDeletionVariables`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface LogUserDeletionVariables {
  userId: string;
  deletedAt: TimestampString;
  ipAddress?: string | null;
  tablesAffected: string;
  storageFilesCleaned: number;
}
```
### Return Type
Recall that executing the `LogUserDeletion` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `LogUserDeletionData`, which is defined in [dataconnect-sdk/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface LogUserDeletionData {
  userDeletionLog_insert: UserDeletionLog_Key;
}
```
### Using `LogUserDeletion`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, logUserDeletion, LogUserDeletionVariables } from '@bragasaude/dataconnect';

// The `LogUserDeletion` mutation requires an argument of type `LogUserDeletionVariables`:
const logUserDeletionVars: LogUserDeletionVariables = {
  userId: ..., 
  deletedAt: ..., 
  ipAddress: ..., // optional
  tablesAffected: ..., 
  storageFilesCleaned: ..., 
};

// Call the `logUserDeletion()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await logUserDeletion(logUserDeletionVars);
// Variables can be defined inline as well.
const { data } = await logUserDeletion({ userId: ..., deletedAt: ..., ipAddress: ..., tablesAffected: ..., storageFilesCleaned: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await logUserDeletion(dataConnect, logUserDeletionVars);

console.log(data.userDeletionLog_insert);

// Or, you can use the `Promise` API.
logUserDeletion(logUserDeletionVars).then((response) => {
  const data = response.data;
  console.log(data.userDeletionLog_insert);
});
```

### Using `LogUserDeletion`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, logUserDeletionRef, LogUserDeletionVariables } from '@bragasaude/dataconnect';

// The `LogUserDeletion` mutation requires an argument of type `LogUserDeletionVariables`:
const logUserDeletionVars: LogUserDeletionVariables = {
  userId: ..., 
  deletedAt: ..., 
  ipAddress: ..., // optional
  tablesAffected: ..., 
  storageFilesCleaned: ..., 
};

// Call the `logUserDeletionRef()` function to get a reference to the mutation.
const ref = logUserDeletionRef(logUserDeletionVars);
// Variables can be defined inline as well.
const ref = logUserDeletionRef({ userId: ..., deletedAt: ..., ipAddress: ..., tablesAffected: ..., storageFilesCleaned: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = logUserDeletionRef(dataConnect, logUserDeletionVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.userDeletionLog_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.userDeletionLog_insert);
});
```

