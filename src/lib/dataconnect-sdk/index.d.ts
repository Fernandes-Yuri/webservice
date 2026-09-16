import { ConnectorConfig, DataConnect, QueryRef, QueryPromise, ExecuteQueryOptions, MutationRef, MutationPromise } from 'firebase/data-connect';

export const connectorConfig: ConnectorConfig;

export type TimestampString = string;
export type UUIDString = string;
export type Int64String = string;
export type DateString = string;




export interface AcceptFamilyBindingData {
  familyBinding_updateMany: number;
}

export interface AcceptFamilyBindingVariables {
  code: string;
  caregiverUserId: string;
  caregiverName: string;
  caregiverRelation: string;
  now: TimestampString;
}

export interface Biometry_Key {
  id: UUIDString;
  __typename?: 'Biometry_Key';
}

export interface ClinicalReference_Key {
  itemKey: string;
  __typename?: 'ClinicalReference_Key';
}

export interface CloseLeagueCycleData {
  leagueCycle_update?: LeagueCycle_Key | null;
}

export interface CloseLeagueCycleVariables {
  cycleId: UUIDString;
}

export interface CreateExamData {
  exam_insert: Exam_Key;
}

export interface CreateExamItemData {
  examItem_insert: ExamItem_Key;
}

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

export interface CreateExamVariables {
  userId: string;
  title: string;
  category: string;
  examDate: DateString;
  fileUrl: string;
  aiExtractedData?: string | null;
}

export interface CreateFamilyBindingData {
  familyBinding_insert: FamilyBinding_Key;
}

export interface CreateFamilyBindingVariables {
  patientId: string;
  caregiverName: string;
  caregiverRelation: string;
  connectionCode: string;
  createdAt: TimestampString;
  expiresAt: TimestampString;
}

export interface CreateFamilyMessageData {
  familyMessage_insert: FamilyMessage_Key;
}

export interface CreateFamilyMessageVariables {
  patientId: string;
  senderName: string;
  messageText: string;
  iconType: string;
}

export interface CreateFeedbackData {
  feedback_insert: Feedback_Key;
}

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

export interface CreateLeagueCycleData {
  leagueCycle_insert: LeagueCycle_Key;
}

export interface CreateLeagueCycleVariables {
  level: number;
  weekStartDate: DateString;
  weekEndDate: DateString;
  status: string;
}

export interface CreateMedicationData {
  medication_insert: Medication_Key;
}

export interface CreateMedicationVariables {
  userId: string;
  name: string;
  dosageMg?: number | null;
  pillQuantity?: number | null;
  scheduleTime: string;
}

export interface CreateSocialPostData {
  socialPost_insert: SocialPost_Key;
}

export interface CreateSocialPostVariables {
  userId: string;
  postType: string;
  title: string;
  description?: string | null;
  relatedMilestoneId?: UUIDString | null;
  createdAt: TimestampString;
}

export interface CreateVitalSignData {
  vitalSign_insert: VitalSign_Key;
}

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

export interface DailyMetric_Key {
  id: UUIDString;
  __typename?: 'DailyMetric_Key';
}

export interface DeleteFamilyBindingsByUserIdData {
  familyBinding_deleteMany: number;
}

export interface DeleteFamilyBindingsByUserIdVariables {
  userId: string;
}

export interface DeleteProfileData {
  profile_delete?: Profile_Key | null;
}

export interface DeleteProfileVariables {
  userId: string;
}

export interface DeleteUserFeedbacksData {
  feedback_deleteMany: number;
}

export interface DeleteUserFeedbacksVariables {
  userId: string;
}

export interface DetectedCondition_Key {
  id: UUIDString;
  __typename?: 'DetectedCondition_Key';
}

export interface ExamItem_Key {
  id: UUIDString;
  __typename?: 'ExamItem_Key';
}

export interface Exam_Key {
  id: UUIDString;
  __typename?: 'Exam_Key';
}

export interface FamilyBinding_Key {
  id: UUIDString;
  __typename?: 'FamilyBinding_Key';
}

export interface FamilyMessage_Key {
  id: UUIDString;
  __typename?: 'FamilyMessage_Key';
}

export interface Feedback_Key {
  id: UUIDString;
  __typename?: 'Feedback_Key';
}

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

export interface FindFamilyBindingByCodeVariables {
  code: string;
}

export interface FoodCatalog_Key {
  id: UUIDString;
  __typename?: 'FoodCatalog_Key';
}

export interface GetActiveCyclesGroupedByLevelData {
  entries: ({
    cycleId: UUIDString;
    level: number;
  })[];
}

export interface GetActiveLeagueCycleData {
  leagueCycles: ({
    id: UUIDString;
    level: number;
    weekStartDate: DateString;
    weekEndDate: DateString;
    status: string;
  } & LeagueCycle_Key)[];
}

export interface GetActiveLeagueCycleVariables {
  level: number;
}

export interface GetActiveLeagueCyclesData {
  leagueCycles: ({
    id: UUIDString;
    level: number;
    weekStartDate: DateString;
    weekEndDate: DateString;
    status: string;
  } & LeagueCycle_Key)[];
}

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

export interface GetDailyMetricsVariables {
  userId: string;
}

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

export interface GetExamItemsByUserVariables {
  userId: string;
}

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

export interface GetExamsByUserVariables {
  userId: string;
}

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

export interface GetExamsVariables {
  userId: string;
}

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

export interface GetFamilyBindingsForCaregiverVariables {
  caregiverId: string;
}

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

export interface GetFamilyBindingsForPatientVariables {
  patientId: string;
}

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

export interface GetFamilyMessagesVariables {
  patientId: string;
}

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

export interface GetFeedbacksVariables {
  userId: string;
}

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

export interface GetGlobalFeedVariables {
  limit: number;
  offset: number;
}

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

export interface GetLeagueMembershipsByCycleVariables {
  cycleId: UUIDString;
  level: number;
}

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

export interface GetMedicationLogsTodayVariables {
  userId: string;
}

export interface GetMedicationsData {
  medications: ({
    id: UUIDString;
    name: string;
    dosageMg?: number | null;
    pillQuantity?: number | null;
    scheduleTime: string;
  } & Medication_Key)[];
}

export interface GetMedicationsVariables {
  userId: string;
}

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

export interface GetMyLeagueMembershipVariables {
  userId: string;
  cycleId: UUIDString;
}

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

export interface GetMyLeagueRankingVariables {
  level: number;
  cycleId: UUIDString;
}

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

export interface GetPatientProfileVariables {
  patientId: string;
}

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

export interface GetPatientVitalSignsVariables {
  patientId: string;
}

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

export interface GetPostReactionsVariables {
  postId: UUIDString;
}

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

export interface GetProfileVariables {
  id: string;
}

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

export interface GetRankedMembershipsVariables {
  cycleId: UUIDString;
  level: number;
}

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

export interface GetVitalSignsVariables {
  userId: string;
}

export interface IncrementUserXpData {
  profile_update?: Profile_Key | null;
}

export interface IncrementUserXpVariables {
  userId: string;
  xpAmount: number;
}

export interface JoinLeagueCycleData {
  leagueMembership_insert: LeagueMembership_Key;
}

export interface JoinLeagueCycleVariables {
  userId: string;
  cycleId: UUIDString;
}

export interface LeagueCycle_Key {
  id: UUIDString;
  __typename?: 'LeagueCycle_Key';
}

export interface LeagueMembership_Key {
  id: UUIDString;
  __typename?: 'LeagueMembership_Key';
}

export interface LogMedicationTakenData {
  medicationLog_insert: MedicationLog_Key;
}

export interface LogMedicationTakenVariables {
  userId: string;
  medicationId: UUIDString;
  takenAt: TimestampString;
}

export interface LogUserDeletionData {
  userDeletionLog_insert: UserDeletionLog_Key;
}

export interface LogUserDeletionVariables {
  userId: string;
  deletedAt: TimestampString;
  ipAddress?: string | null;
  tablesAffected: string;
  storageFilesCleaned: number;
}

export interface MarkCycleAsErrorData {
  leagueCycle_update?: LeagueCycle_Key | null;
}

export interface MarkCycleAsErrorVariables {
  cycleId: UUIDString;
}

export interface MarkFamilyMessageAsReadData {
  familyMessage_updateMany: number;
}

export interface MarkFamilyMessageAsReadVariables {
  messageId: UUIDString;
  patientId: string;
}

export interface MedicationLog_Key {
  id: UUIDString;
  __typename?: 'MedicationLog_Key';
}

export interface Medication_Key {
  id: UUIDString;
  __typename?: 'Medication_Key';
}

export interface Milestone_Key {
  id: UUIDString;
  __typename?: 'Milestone_Key';
}

export interface PostReaction_Key {
  id: UUIDString;
  __typename?: 'PostReaction_Key';
}

export interface Profile_Key {
  id: string;
  __typename?: 'Profile_Key';
}

export interface ReactToPostData {
  postReaction_insert: PostReaction_Key;
}

export interface ReactToPostVariables {
  postId: UUIDString;
  userId: string;
  reactionType: string;
  createdAt: TimestampString;
}

export interface RemovePostReactionData {
  postReaction_deleteMany: number;
}

export interface RemovePostReactionVariables {
  postId: UUIDString;
  userId: string;
}

export interface RevokeFamilyBindingData {
  familyBinding_update?: FamilyBinding_Key | null;
}

export interface RevokeFamilyBindingVariables {
  bindingId: UUIDString;
  patientId: string;
}

export interface SocialPost_Key {
  id: UUIDString;
  __typename?: 'SocialPost_Key';
}

export interface UpdateExamItemData {
  examItem_updateMany: number;
}

export interface UpdateExamItemVariables {
  id: UUIDString;
  userId: string;
  status: string;
}

export interface UpdateLeagueMembershipOutcomeData {
  leagueMembership_update?: LeagueMembership_Key | null;
}

export interface UpdateLeagueMembershipOutcomeVariables {
  membershipId: UUIDString;
  rankAtClose: number;
  outcome: string;
}

export interface UpdateLeagueMembershipXpData {
  leagueMembership_update?: LeagueMembership_Key | null;
}

export interface UpdateLeagueMembershipXpVariables {
  id: UUIDString;
  xpEarned: number;
}

export interface UpdateProfileGamificationData {
  profile_update?: Profile_Key | null;
}

export interface UpdateProfileGamificationVariables {
  userId: string;
  currentXp?: number | null;
  totalXp?: number | null;
  currentLevel?: number | null;
  currentStreak?: number | null;
  lastXpAt?: TimestampString | null;
}

export interface UpsertDailyMetricData {
  dailyMetric_upsert: DailyMetric_Key;
}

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

export interface UpsertExamItemData {
  examItem_upsert: ExamItem_Key;
}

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

export interface UpsertProfileData {
  profile_upsert: Profile_Key;
}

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

export interface UserConsumption_Key {
  id: UUIDString;
  __typename?: 'UserConsumption_Key';
}

export interface UserDeletionLog_Key {
  id: UUIDString;
  __typename?: 'UserDeletionLog_Key';
}

export interface VitalSign_Key {
  id: UUIDString;
  __typename?: 'VitalSign_Key';
}

interface UpsertProfileRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpsertProfileVariables): MutationRef<UpsertProfileData, UpsertProfileVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpsertProfileVariables): MutationRef<UpsertProfileData, UpsertProfileVariables>;
  operationName: string;
}
export const upsertProfileRef: UpsertProfileRef;

export function upsertProfile(vars: UpsertProfileVariables): MutationPromise<UpsertProfileData, UpsertProfileVariables>;
export function upsertProfile(dc: DataConnect, vars: UpsertProfileVariables): MutationPromise<UpsertProfileData, UpsertProfileVariables>;

interface CreateVitalSignRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateVitalSignVariables): MutationRef<CreateVitalSignData, CreateVitalSignVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateVitalSignVariables): MutationRef<CreateVitalSignData, CreateVitalSignVariables>;
  operationName: string;
}
export const createVitalSignRef: CreateVitalSignRef;

export function createVitalSign(vars: CreateVitalSignVariables): MutationPromise<CreateVitalSignData, CreateVitalSignVariables>;
export function createVitalSign(dc: DataConnect, vars: CreateVitalSignVariables): MutationPromise<CreateVitalSignData, CreateVitalSignVariables>;

interface CreateMedicationRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMedicationVariables): MutationRef<CreateMedicationData, CreateMedicationVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateMedicationVariables): MutationRef<CreateMedicationData, CreateMedicationVariables>;
  operationName: string;
}
export const createMedicationRef: CreateMedicationRef;

export function createMedication(vars: CreateMedicationVariables): MutationPromise<CreateMedicationData, CreateMedicationVariables>;
export function createMedication(dc: DataConnect, vars: CreateMedicationVariables): MutationPromise<CreateMedicationData, CreateMedicationVariables>;

interface LogMedicationTakenRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: LogMedicationTakenVariables): MutationRef<LogMedicationTakenData, LogMedicationTakenVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: LogMedicationTakenVariables): MutationRef<LogMedicationTakenData, LogMedicationTakenVariables>;
  operationName: string;
}
export const logMedicationTakenRef: LogMedicationTakenRef;

export function logMedicationTaken(vars: LogMedicationTakenVariables): MutationPromise<LogMedicationTakenData, LogMedicationTakenVariables>;
export function logMedicationTaken(dc: DataConnect, vars: LogMedicationTakenVariables): MutationPromise<LogMedicationTakenData, LogMedicationTakenVariables>;

interface CreateExamRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateExamVariables): MutationRef<CreateExamData, CreateExamVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateExamVariables): MutationRef<CreateExamData, CreateExamVariables>;
  operationName: string;
}
export const createExamRef: CreateExamRef;

export function createExam(vars: CreateExamVariables): MutationPromise<CreateExamData, CreateExamVariables>;
export function createExam(dc: DataConnect, vars: CreateExamVariables): MutationPromise<CreateExamData, CreateExamVariables>;

interface CreateExamItemRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateExamItemVariables): MutationRef<CreateExamItemData, CreateExamItemVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateExamItemVariables): MutationRef<CreateExamItemData, CreateExamItemVariables>;
  operationName: string;
}
export const createExamItemRef: CreateExamItemRef;

export function createExamItem(vars: CreateExamItemVariables): MutationPromise<CreateExamItemData, CreateExamItemVariables>;
export function createExamItem(dc: DataConnect, vars: CreateExamItemVariables): MutationPromise<CreateExamItemData, CreateExamItemVariables>;

interface UpdateExamItemRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateExamItemVariables): MutationRef<UpdateExamItemData, UpdateExamItemVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateExamItemVariables): MutationRef<UpdateExamItemData, UpdateExamItemVariables>;
  operationName: string;
}
export const updateExamItemRef: UpdateExamItemRef;

export function updateExamItem(vars: UpdateExamItemVariables): MutationPromise<UpdateExamItemData, UpdateExamItemVariables>;
export function updateExamItem(dc: DataConnect, vars: UpdateExamItemVariables): MutationPromise<UpdateExamItemData, UpdateExamItemVariables>;

interface UpsertExamItemRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpsertExamItemVariables): MutationRef<UpsertExamItemData, UpsertExamItemVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpsertExamItemVariables): MutationRef<UpsertExamItemData, UpsertExamItemVariables>;
  operationName: string;
}
export const upsertExamItemRef: UpsertExamItemRef;

export function upsertExamItem(vars: UpsertExamItemVariables): MutationPromise<UpsertExamItemData, UpsertExamItemVariables>;
export function upsertExamItem(dc: DataConnect, vars: UpsertExamItemVariables): MutationPromise<UpsertExamItemData, UpsertExamItemVariables>;

interface UpsertDailyMetricRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpsertDailyMetricVariables): MutationRef<UpsertDailyMetricData, UpsertDailyMetricVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpsertDailyMetricVariables): MutationRef<UpsertDailyMetricData, UpsertDailyMetricVariables>;
  operationName: string;
}
export const upsertDailyMetricRef: UpsertDailyMetricRef;

export function upsertDailyMetric(vars: UpsertDailyMetricVariables): MutationPromise<UpsertDailyMetricData, UpsertDailyMetricVariables>;
export function upsertDailyMetric(dc: DataConnect, vars: UpsertDailyMetricVariables): MutationPromise<UpsertDailyMetricData, UpsertDailyMetricVariables>;

interface CreateFeedbackRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateFeedbackVariables): MutationRef<CreateFeedbackData, CreateFeedbackVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateFeedbackVariables): MutationRef<CreateFeedbackData, CreateFeedbackVariables>;
  operationName: string;
}
export const createFeedbackRef: CreateFeedbackRef;

export function createFeedback(vars: CreateFeedbackVariables): MutationPromise<CreateFeedbackData, CreateFeedbackVariables>;
export function createFeedback(dc: DataConnect, vars: CreateFeedbackVariables): MutationPromise<CreateFeedbackData, CreateFeedbackVariables>;

interface UpdateProfileGamificationRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateProfileGamificationVariables): MutationRef<UpdateProfileGamificationData, UpdateProfileGamificationVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateProfileGamificationVariables): MutationRef<UpdateProfileGamificationData, UpdateProfileGamificationVariables>;
  operationName: string;
}
export const updateProfileGamificationRef: UpdateProfileGamificationRef;

export function updateProfileGamification(vars: UpdateProfileGamificationVariables): MutationPromise<UpdateProfileGamificationData, UpdateProfileGamificationVariables>;
export function updateProfileGamification(dc: DataConnect, vars: UpdateProfileGamificationVariables): MutationPromise<UpdateProfileGamificationData, UpdateProfileGamificationVariables>;

interface CreateLeagueCycleRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateLeagueCycleVariables): MutationRef<CreateLeagueCycleData, CreateLeagueCycleVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateLeagueCycleVariables): MutationRef<CreateLeagueCycleData, CreateLeagueCycleVariables>;
  operationName: string;
}
export const createLeagueCycleRef: CreateLeagueCycleRef;

export function createLeagueCycle(vars: CreateLeagueCycleVariables): MutationPromise<CreateLeagueCycleData, CreateLeagueCycleVariables>;
export function createLeagueCycle(dc: DataConnect, vars: CreateLeagueCycleVariables): MutationPromise<CreateLeagueCycleData, CreateLeagueCycleVariables>;

interface JoinLeagueCycleRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: JoinLeagueCycleVariables): MutationRef<JoinLeagueCycleData, JoinLeagueCycleVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: JoinLeagueCycleVariables): MutationRef<JoinLeagueCycleData, JoinLeagueCycleVariables>;
  operationName: string;
}
export const joinLeagueCycleRef: JoinLeagueCycleRef;

export function joinLeagueCycle(vars: JoinLeagueCycleVariables): MutationPromise<JoinLeagueCycleData, JoinLeagueCycleVariables>;
export function joinLeagueCycle(dc: DataConnect, vars: JoinLeagueCycleVariables): MutationPromise<JoinLeagueCycleData, JoinLeagueCycleVariables>;

interface UpdateLeagueMembershipXpRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateLeagueMembershipXpVariables): MutationRef<UpdateLeagueMembershipXpData, UpdateLeagueMembershipXpVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateLeagueMembershipXpVariables): MutationRef<UpdateLeagueMembershipXpData, UpdateLeagueMembershipXpVariables>;
  operationName: string;
}
export const updateLeagueMembershipXpRef: UpdateLeagueMembershipXpRef;

export function updateLeagueMembershipXp(vars: UpdateLeagueMembershipXpVariables): MutationPromise<UpdateLeagueMembershipXpData, UpdateLeagueMembershipXpVariables>;
export function updateLeagueMembershipXp(dc: DataConnect, vars: UpdateLeagueMembershipXpVariables): MutationPromise<UpdateLeagueMembershipXpData, UpdateLeagueMembershipXpVariables>;

interface UpdateLeagueMembershipOutcomeRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateLeagueMembershipOutcomeVariables): MutationRef<UpdateLeagueMembershipOutcomeData, UpdateLeagueMembershipOutcomeVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateLeagueMembershipOutcomeVariables): MutationRef<UpdateLeagueMembershipOutcomeData, UpdateLeagueMembershipOutcomeVariables>;
  operationName: string;
}
export const updateLeagueMembershipOutcomeRef: UpdateLeagueMembershipOutcomeRef;

export function updateLeagueMembershipOutcome(vars: UpdateLeagueMembershipOutcomeVariables): MutationPromise<UpdateLeagueMembershipOutcomeData, UpdateLeagueMembershipOutcomeVariables>;
export function updateLeagueMembershipOutcome(dc: DataConnect, vars: UpdateLeagueMembershipOutcomeVariables): MutationPromise<UpdateLeagueMembershipOutcomeData, UpdateLeagueMembershipOutcomeVariables>;

interface CloseLeagueCycleRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CloseLeagueCycleVariables): MutationRef<CloseLeagueCycleData, CloseLeagueCycleVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CloseLeagueCycleVariables): MutationRef<CloseLeagueCycleData, CloseLeagueCycleVariables>;
  operationName: string;
}
export const closeLeagueCycleRef: CloseLeagueCycleRef;

export function closeLeagueCycle(vars: CloseLeagueCycleVariables): MutationPromise<CloseLeagueCycleData, CloseLeagueCycleVariables>;
export function closeLeagueCycle(dc: DataConnect, vars: CloseLeagueCycleVariables): MutationPromise<CloseLeagueCycleData, CloseLeagueCycleVariables>;

interface MarkCycleAsErrorRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: MarkCycleAsErrorVariables): MutationRef<MarkCycleAsErrorData, MarkCycleAsErrorVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: MarkCycleAsErrorVariables): MutationRef<MarkCycleAsErrorData, MarkCycleAsErrorVariables>;
  operationName: string;
}
export const markCycleAsErrorRef: MarkCycleAsErrorRef;

export function markCycleAsError(vars: MarkCycleAsErrorVariables): MutationPromise<MarkCycleAsErrorData, MarkCycleAsErrorVariables>;
export function markCycleAsError(dc: DataConnect, vars: MarkCycleAsErrorVariables): MutationPromise<MarkCycleAsErrorData, MarkCycleAsErrorVariables>;

interface IncrementUserXpRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: IncrementUserXpVariables): MutationRef<IncrementUserXpData, IncrementUserXpVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: IncrementUserXpVariables): MutationRef<IncrementUserXpData, IncrementUserXpVariables>;
  operationName: string;
}
export const incrementUserXpRef: IncrementUserXpRef;

export function incrementUserXp(vars: IncrementUserXpVariables): MutationPromise<IncrementUserXpData, IncrementUserXpVariables>;
export function incrementUserXp(dc: DataConnect, vars: IncrementUserXpVariables): MutationPromise<IncrementUserXpData, IncrementUserXpVariables>;

interface CreateSocialPostRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateSocialPostVariables): MutationRef<CreateSocialPostData, CreateSocialPostVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateSocialPostVariables): MutationRef<CreateSocialPostData, CreateSocialPostVariables>;
  operationName: string;
}
export const createSocialPostRef: CreateSocialPostRef;

export function createSocialPost(vars: CreateSocialPostVariables): MutationPromise<CreateSocialPostData, CreateSocialPostVariables>;
export function createSocialPost(dc: DataConnect, vars: CreateSocialPostVariables): MutationPromise<CreateSocialPostData, CreateSocialPostVariables>;

interface ReactToPostRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ReactToPostVariables): MutationRef<ReactToPostData, ReactToPostVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ReactToPostVariables): MutationRef<ReactToPostData, ReactToPostVariables>;
  operationName: string;
}
export const reactToPostRef: ReactToPostRef;

export function reactToPost(vars: ReactToPostVariables): MutationPromise<ReactToPostData, ReactToPostVariables>;
export function reactToPost(dc: DataConnect, vars: ReactToPostVariables): MutationPromise<ReactToPostData, ReactToPostVariables>;

interface RemovePostReactionRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: RemovePostReactionVariables): MutationRef<RemovePostReactionData, RemovePostReactionVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: RemovePostReactionVariables): MutationRef<RemovePostReactionData, RemovePostReactionVariables>;
  operationName: string;
}
export const removePostReactionRef: RemovePostReactionRef;

export function removePostReaction(vars: RemovePostReactionVariables): MutationPromise<RemovePostReactionData, RemovePostReactionVariables>;
export function removePostReaction(dc: DataConnect, vars: RemovePostReactionVariables): MutationPromise<RemovePostReactionData, RemovePostReactionVariables>;

interface CreateFamilyBindingRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateFamilyBindingVariables): MutationRef<CreateFamilyBindingData, CreateFamilyBindingVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateFamilyBindingVariables): MutationRef<CreateFamilyBindingData, CreateFamilyBindingVariables>;
  operationName: string;
}
export const createFamilyBindingRef: CreateFamilyBindingRef;

export function createFamilyBinding(vars: CreateFamilyBindingVariables): MutationPromise<CreateFamilyBindingData, CreateFamilyBindingVariables>;
export function createFamilyBinding(dc: DataConnect, vars: CreateFamilyBindingVariables): MutationPromise<CreateFamilyBindingData, CreateFamilyBindingVariables>;

interface AcceptFamilyBindingRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AcceptFamilyBindingVariables): MutationRef<AcceptFamilyBindingData, AcceptFamilyBindingVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AcceptFamilyBindingVariables): MutationRef<AcceptFamilyBindingData, AcceptFamilyBindingVariables>;
  operationName: string;
}
export const acceptFamilyBindingRef: AcceptFamilyBindingRef;

export function acceptFamilyBinding(vars: AcceptFamilyBindingVariables): MutationPromise<AcceptFamilyBindingData, AcceptFamilyBindingVariables>;
export function acceptFamilyBinding(dc: DataConnect, vars: AcceptFamilyBindingVariables): MutationPromise<AcceptFamilyBindingData, AcceptFamilyBindingVariables>;

interface RevokeFamilyBindingRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: RevokeFamilyBindingVariables): MutationRef<RevokeFamilyBindingData, RevokeFamilyBindingVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: RevokeFamilyBindingVariables): MutationRef<RevokeFamilyBindingData, RevokeFamilyBindingVariables>;
  operationName: string;
}
export const revokeFamilyBindingRef: RevokeFamilyBindingRef;

export function revokeFamilyBinding(vars: RevokeFamilyBindingVariables): MutationPromise<RevokeFamilyBindingData, RevokeFamilyBindingVariables>;
export function revokeFamilyBinding(dc: DataConnect, vars: RevokeFamilyBindingVariables): MutationPromise<RevokeFamilyBindingData, RevokeFamilyBindingVariables>;

interface CreateFamilyMessageRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateFamilyMessageVariables): MutationRef<CreateFamilyMessageData, CreateFamilyMessageVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateFamilyMessageVariables): MutationRef<CreateFamilyMessageData, CreateFamilyMessageVariables>;
  operationName: string;
}
export const createFamilyMessageRef: CreateFamilyMessageRef;

export function createFamilyMessage(vars: CreateFamilyMessageVariables): MutationPromise<CreateFamilyMessageData, CreateFamilyMessageVariables>;
export function createFamilyMessage(dc: DataConnect, vars: CreateFamilyMessageVariables): MutationPromise<CreateFamilyMessageData, CreateFamilyMessageVariables>;

interface MarkFamilyMessageAsReadRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: MarkFamilyMessageAsReadVariables): MutationRef<MarkFamilyMessageAsReadData, MarkFamilyMessageAsReadVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: MarkFamilyMessageAsReadVariables): MutationRef<MarkFamilyMessageAsReadData, MarkFamilyMessageAsReadVariables>;
  operationName: string;
}
export const markFamilyMessageAsReadRef: MarkFamilyMessageAsReadRef;

export function markFamilyMessageAsRead(vars: MarkFamilyMessageAsReadVariables): MutationPromise<MarkFamilyMessageAsReadData, MarkFamilyMessageAsReadVariables>;
export function markFamilyMessageAsRead(dc: DataConnect, vars: MarkFamilyMessageAsReadVariables): MutationPromise<MarkFamilyMessageAsReadData, MarkFamilyMessageAsReadVariables>;

interface DeleteUserFeedbacksRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteUserFeedbacksVariables): MutationRef<DeleteUserFeedbacksData, DeleteUserFeedbacksVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: DeleteUserFeedbacksVariables): MutationRef<DeleteUserFeedbacksData, DeleteUserFeedbacksVariables>;
  operationName: string;
}
export const deleteUserFeedbacksRef: DeleteUserFeedbacksRef;

export function deleteUserFeedbacks(vars: DeleteUserFeedbacksVariables): MutationPromise<DeleteUserFeedbacksData, DeleteUserFeedbacksVariables>;
export function deleteUserFeedbacks(dc: DataConnect, vars: DeleteUserFeedbacksVariables): MutationPromise<DeleteUserFeedbacksData, DeleteUserFeedbacksVariables>;

interface DeleteFamilyBindingsByUserIdRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteFamilyBindingsByUserIdVariables): MutationRef<DeleteFamilyBindingsByUserIdData, DeleteFamilyBindingsByUserIdVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: DeleteFamilyBindingsByUserIdVariables): MutationRef<DeleteFamilyBindingsByUserIdData, DeleteFamilyBindingsByUserIdVariables>;
  operationName: string;
}
export const deleteFamilyBindingsByUserIdRef: DeleteFamilyBindingsByUserIdRef;

export function deleteFamilyBindingsByUserId(vars: DeleteFamilyBindingsByUserIdVariables): MutationPromise<DeleteFamilyBindingsByUserIdData, DeleteFamilyBindingsByUserIdVariables>;
export function deleteFamilyBindingsByUserId(dc: DataConnect, vars: DeleteFamilyBindingsByUserIdVariables): MutationPromise<DeleteFamilyBindingsByUserIdData, DeleteFamilyBindingsByUserIdVariables>;

interface DeleteProfileRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteProfileVariables): MutationRef<DeleteProfileData, DeleteProfileVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: DeleteProfileVariables): MutationRef<DeleteProfileData, DeleteProfileVariables>;
  operationName: string;
}
export const deleteProfileRef: DeleteProfileRef;

export function deleteProfile(vars: DeleteProfileVariables): MutationPromise<DeleteProfileData, DeleteProfileVariables>;
export function deleteProfile(dc: DataConnect, vars: DeleteProfileVariables): MutationPromise<DeleteProfileData, DeleteProfileVariables>;

interface LogUserDeletionRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: LogUserDeletionVariables): MutationRef<LogUserDeletionData, LogUserDeletionVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: LogUserDeletionVariables): MutationRef<LogUserDeletionData, LogUserDeletionVariables>;
  operationName: string;
}
export const logUserDeletionRef: LogUserDeletionRef;

export function logUserDeletion(vars: LogUserDeletionVariables): MutationPromise<LogUserDeletionData, LogUserDeletionVariables>;
export function logUserDeletion(dc: DataConnect, vars: LogUserDeletionVariables): MutationPromise<LogUserDeletionData, LogUserDeletionVariables>;

interface GetExamsByUserRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetExamsByUserVariables): QueryRef<GetExamsByUserData, GetExamsByUserVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetExamsByUserVariables): QueryRef<GetExamsByUserData, GetExamsByUserVariables>;
  operationName: string;
}
export const getExamsByUserRef: GetExamsByUserRef;

export function getExamsByUser(vars: GetExamsByUserVariables, options?: ExecuteQueryOptions): QueryPromise<GetExamsByUserData, GetExamsByUserVariables>;
export function getExamsByUser(dc: DataConnect, vars: GetExamsByUserVariables, options?: ExecuteQueryOptions): QueryPromise<GetExamsByUserData, GetExamsByUserVariables>;

interface GetExamItemsByUserRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetExamItemsByUserVariables): QueryRef<GetExamItemsByUserData, GetExamItemsByUserVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetExamItemsByUserVariables): QueryRef<GetExamItemsByUserData, GetExamItemsByUserVariables>;
  operationName: string;
}
export const getExamItemsByUserRef: GetExamItemsByUserRef;

export function getExamItemsByUser(vars: GetExamItemsByUserVariables, options?: ExecuteQueryOptions): QueryPromise<GetExamItemsByUserData, GetExamItemsByUserVariables>;
export function getExamItemsByUser(dc: DataConnect, vars: GetExamItemsByUserVariables, options?: ExecuteQueryOptions): QueryPromise<GetExamItemsByUserData, GetExamItemsByUserVariables>;

interface GetProfileRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetProfileVariables): QueryRef<GetProfileData, GetProfileVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetProfileVariables): QueryRef<GetProfileData, GetProfileVariables>;
  operationName: string;
}
export const getProfileRef: GetProfileRef;

export function getProfile(vars: GetProfileVariables, options?: ExecuteQueryOptions): QueryPromise<GetProfileData, GetProfileVariables>;
export function getProfile(dc: DataConnect, vars: GetProfileVariables, options?: ExecuteQueryOptions): QueryPromise<GetProfileData, GetProfileVariables>;

interface GetVitalSignsRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetVitalSignsVariables): QueryRef<GetVitalSignsData, GetVitalSignsVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetVitalSignsVariables): QueryRef<GetVitalSignsData, GetVitalSignsVariables>;
  operationName: string;
}
export const getVitalSignsRef: GetVitalSignsRef;

export function getVitalSigns(vars: GetVitalSignsVariables, options?: ExecuteQueryOptions): QueryPromise<GetVitalSignsData, GetVitalSignsVariables>;
export function getVitalSigns(dc: DataConnect, vars: GetVitalSignsVariables, options?: ExecuteQueryOptions): QueryPromise<GetVitalSignsData, GetVitalSignsVariables>;

interface GetMedicationsRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetMedicationsVariables): QueryRef<GetMedicationsData, GetMedicationsVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetMedicationsVariables): QueryRef<GetMedicationsData, GetMedicationsVariables>;
  operationName: string;
}
export const getMedicationsRef: GetMedicationsRef;

export function getMedications(vars: GetMedicationsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMedicationsData, GetMedicationsVariables>;
export function getMedications(dc: DataConnect, vars: GetMedicationsVariables, options?: ExecuteQueryOptions): QueryPromise<GetMedicationsData, GetMedicationsVariables>;

interface GetMedicationLogsTodayRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetMedicationLogsTodayVariables): QueryRef<GetMedicationLogsTodayData, GetMedicationLogsTodayVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetMedicationLogsTodayVariables): QueryRef<GetMedicationLogsTodayData, GetMedicationLogsTodayVariables>;
  operationName: string;
}
export const getMedicationLogsTodayRef: GetMedicationLogsTodayRef;

export function getMedicationLogsToday(vars: GetMedicationLogsTodayVariables, options?: ExecuteQueryOptions): QueryPromise<GetMedicationLogsTodayData, GetMedicationLogsTodayVariables>;
export function getMedicationLogsToday(dc: DataConnect, vars: GetMedicationLogsTodayVariables, options?: ExecuteQueryOptions): QueryPromise<GetMedicationLogsTodayData, GetMedicationLogsTodayVariables>;

interface GetExamsRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetExamsVariables): QueryRef<GetExamsData, GetExamsVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetExamsVariables): QueryRef<GetExamsData, GetExamsVariables>;
  operationName: string;
}
export const getExamsRef: GetExamsRef;

export function getExams(vars: GetExamsVariables, options?: ExecuteQueryOptions): QueryPromise<GetExamsData, GetExamsVariables>;
export function getExams(dc: DataConnect, vars: GetExamsVariables, options?: ExecuteQueryOptions): QueryPromise<GetExamsData, GetExamsVariables>;

interface GetClinicalReferencesRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetClinicalReferencesData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<GetClinicalReferencesData, undefined>;
  operationName: string;
}
export const getClinicalReferencesRef: GetClinicalReferencesRef;

export function getClinicalReferences(options?: ExecuteQueryOptions): QueryPromise<GetClinicalReferencesData, undefined>;
export function getClinicalReferences(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetClinicalReferencesData, undefined>;

interface GetFeedbacksRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetFeedbacksVariables): QueryRef<GetFeedbacksData, GetFeedbacksVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetFeedbacksVariables): QueryRef<GetFeedbacksData, GetFeedbacksVariables>;
  operationName: string;
}
export const getFeedbacksRef: GetFeedbacksRef;

export function getFeedbacks(vars: GetFeedbacksVariables, options?: ExecuteQueryOptions): QueryPromise<GetFeedbacksData, GetFeedbacksVariables>;
export function getFeedbacks(dc: DataConnect, vars: GetFeedbacksVariables, options?: ExecuteQueryOptions): QueryPromise<GetFeedbacksData, GetFeedbacksVariables>;

interface GetDailyMetricsRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetDailyMetricsVariables): QueryRef<GetDailyMetricsData, GetDailyMetricsVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetDailyMetricsVariables): QueryRef<GetDailyMetricsData, GetDailyMetricsVariables>;
  operationName: string;
}
export const getDailyMetricsRef: GetDailyMetricsRef;

export function getDailyMetrics(vars: GetDailyMetricsVariables, options?: ExecuteQueryOptions): QueryPromise<GetDailyMetricsData, GetDailyMetricsVariables>;
export function getDailyMetrics(dc: DataConnect, vars: GetDailyMetricsVariables, options?: ExecuteQueryOptions): QueryPromise<GetDailyMetricsData, GetDailyMetricsVariables>;

interface GetMyLeagueRankingRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetMyLeagueRankingVariables): QueryRef<GetMyLeagueRankingData, GetMyLeagueRankingVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetMyLeagueRankingVariables): QueryRef<GetMyLeagueRankingData, GetMyLeagueRankingVariables>;
  operationName: string;
}
export const getMyLeagueRankingRef: GetMyLeagueRankingRef;

export function getMyLeagueRanking(vars: GetMyLeagueRankingVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyLeagueRankingData, GetMyLeagueRankingVariables>;
export function getMyLeagueRanking(dc: DataConnect, vars: GetMyLeagueRankingVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyLeagueRankingData, GetMyLeagueRankingVariables>;

interface GetMyLeagueMembershipRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetMyLeagueMembershipVariables): QueryRef<GetMyLeagueMembershipData, GetMyLeagueMembershipVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetMyLeagueMembershipVariables): QueryRef<GetMyLeagueMembershipData, GetMyLeagueMembershipVariables>;
  operationName: string;
}
export const getMyLeagueMembershipRef: GetMyLeagueMembershipRef;

export function getMyLeagueMembership(vars: GetMyLeagueMembershipVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyLeagueMembershipData, GetMyLeagueMembershipVariables>;
export function getMyLeagueMembership(dc: DataConnect, vars: GetMyLeagueMembershipVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyLeagueMembershipData, GetMyLeagueMembershipVariables>;

interface GetActiveLeagueCycleRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetActiveLeagueCycleVariables): QueryRef<GetActiveLeagueCycleData, GetActiveLeagueCycleVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetActiveLeagueCycleVariables): QueryRef<GetActiveLeagueCycleData, GetActiveLeagueCycleVariables>;
  operationName: string;
}
export const getActiveLeagueCycleRef: GetActiveLeagueCycleRef;

export function getActiveLeagueCycle(vars: GetActiveLeagueCycleVariables, options?: ExecuteQueryOptions): QueryPromise<GetActiveLeagueCycleData, GetActiveLeagueCycleVariables>;
export function getActiveLeagueCycle(dc: DataConnect, vars: GetActiveLeagueCycleVariables, options?: ExecuteQueryOptions): QueryPromise<GetActiveLeagueCycleData, GetActiveLeagueCycleVariables>;

interface GetActiveLeagueCyclesRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetActiveLeagueCyclesData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<GetActiveLeagueCyclesData, undefined>;
  operationName: string;
}
export const getActiveLeagueCyclesRef: GetActiveLeagueCyclesRef;

export function getActiveLeagueCycles(options?: ExecuteQueryOptions): QueryPromise<GetActiveLeagueCyclesData, undefined>;
export function getActiveLeagueCycles(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetActiveLeagueCyclesData, undefined>;

interface GetActiveCyclesGroupedByLevelRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetActiveCyclesGroupedByLevelData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<GetActiveCyclesGroupedByLevelData, undefined>;
  operationName: string;
}
export const getActiveCyclesGroupedByLevelRef: GetActiveCyclesGroupedByLevelRef;

export function getActiveCyclesGroupedByLevel(options?: ExecuteQueryOptions): QueryPromise<GetActiveCyclesGroupedByLevelData, undefined>;
export function getActiveCyclesGroupedByLevel(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetActiveCyclesGroupedByLevelData, undefined>;

interface GetRankedMembershipsRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetRankedMembershipsVariables): QueryRef<GetRankedMembershipsData, GetRankedMembershipsVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetRankedMembershipsVariables): QueryRef<GetRankedMembershipsData, GetRankedMembershipsVariables>;
  operationName: string;
}
export const getRankedMembershipsRef: GetRankedMembershipsRef;

export function getRankedMemberships(vars: GetRankedMembershipsVariables, options?: ExecuteQueryOptions): QueryPromise<GetRankedMembershipsData, GetRankedMembershipsVariables>;
export function getRankedMemberships(dc: DataConnect, vars: GetRankedMembershipsVariables, options?: ExecuteQueryOptions): QueryPromise<GetRankedMembershipsData, GetRankedMembershipsVariables>;

interface GetLeagueMembershipsByCycleRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetLeagueMembershipsByCycleVariables): QueryRef<GetLeagueMembershipsByCycleData, GetLeagueMembershipsByCycleVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetLeagueMembershipsByCycleVariables): QueryRef<GetLeagueMembershipsByCycleData, GetLeagueMembershipsByCycleVariables>;
  operationName: string;
}
export const getLeagueMembershipsByCycleRef: GetLeagueMembershipsByCycleRef;

export function getLeagueMembershipsByCycle(vars: GetLeagueMembershipsByCycleVariables, options?: ExecuteQueryOptions): QueryPromise<GetLeagueMembershipsByCycleData, GetLeagueMembershipsByCycleVariables>;
export function getLeagueMembershipsByCycle(dc: DataConnect, vars: GetLeagueMembershipsByCycleVariables, options?: ExecuteQueryOptions): QueryPromise<GetLeagueMembershipsByCycleData, GetLeagueMembershipsByCycleVariables>;

interface GetGlobalFeedRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetGlobalFeedVariables): QueryRef<GetGlobalFeedData, GetGlobalFeedVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetGlobalFeedVariables): QueryRef<GetGlobalFeedData, GetGlobalFeedVariables>;
  operationName: string;
}
export const getGlobalFeedRef: GetGlobalFeedRef;

export function getGlobalFeed(vars: GetGlobalFeedVariables, options?: ExecuteQueryOptions): QueryPromise<GetGlobalFeedData, GetGlobalFeedVariables>;
export function getGlobalFeed(dc: DataConnect, vars: GetGlobalFeedVariables, options?: ExecuteQueryOptions): QueryPromise<GetGlobalFeedData, GetGlobalFeedVariables>;

interface GetPostReactionsRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetPostReactionsVariables): QueryRef<GetPostReactionsData, GetPostReactionsVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetPostReactionsVariables): QueryRef<GetPostReactionsData, GetPostReactionsVariables>;
  operationName: string;
}
export const getPostReactionsRef: GetPostReactionsRef;

export function getPostReactions(vars: GetPostReactionsVariables, options?: ExecuteQueryOptions): QueryPromise<GetPostReactionsData, GetPostReactionsVariables>;
export function getPostReactions(dc: DataConnect, vars: GetPostReactionsVariables, options?: ExecuteQueryOptions): QueryPromise<GetPostReactionsData, GetPostReactionsVariables>;

interface GetFamilyBindingsForPatientRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetFamilyBindingsForPatientVariables): QueryRef<GetFamilyBindingsForPatientData, GetFamilyBindingsForPatientVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetFamilyBindingsForPatientVariables): QueryRef<GetFamilyBindingsForPatientData, GetFamilyBindingsForPatientVariables>;
  operationName: string;
}
export const getFamilyBindingsForPatientRef: GetFamilyBindingsForPatientRef;

export function getFamilyBindingsForPatient(vars: GetFamilyBindingsForPatientVariables, options?: ExecuteQueryOptions): QueryPromise<GetFamilyBindingsForPatientData, GetFamilyBindingsForPatientVariables>;
export function getFamilyBindingsForPatient(dc: DataConnect, vars: GetFamilyBindingsForPatientVariables, options?: ExecuteQueryOptions): QueryPromise<GetFamilyBindingsForPatientData, GetFamilyBindingsForPatientVariables>;

interface GetFamilyBindingsForCaregiverRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetFamilyBindingsForCaregiverVariables): QueryRef<GetFamilyBindingsForCaregiverData, GetFamilyBindingsForCaregiverVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetFamilyBindingsForCaregiverVariables): QueryRef<GetFamilyBindingsForCaregiverData, GetFamilyBindingsForCaregiverVariables>;
  operationName: string;
}
export const getFamilyBindingsForCaregiverRef: GetFamilyBindingsForCaregiverRef;

export function getFamilyBindingsForCaregiver(vars: GetFamilyBindingsForCaregiverVariables, options?: ExecuteQueryOptions): QueryPromise<GetFamilyBindingsForCaregiverData, GetFamilyBindingsForCaregiverVariables>;
export function getFamilyBindingsForCaregiver(dc: DataConnect, vars: GetFamilyBindingsForCaregiverVariables, options?: ExecuteQueryOptions): QueryPromise<GetFamilyBindingsForCaregiverData, GetFamilyBindingsForCaregiverVariables>;

interface FindFamilyBindingByCodeRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: FindFamilyBindingByCodeVariables): QueryRef<FindFamilyBindingByCodeData, FindFamilyBindingByCodeVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: FindFamilyBindingByCodeVariables): QueryRef<FindFamilyBindingByCodeData, FindFamilyBindingByCodeVariables>;
  operationName: string;
}
export const findFamilyBindingByCodeRef: FindFamilyBindingByCodeRef;

export function findFamilyBindingByCode(vars: FindFamilyBindingByCodeVariables, options?: ExecuteQueryOptions): QueryPromise<FindFamilyBindingByCodeData, FindFamilyBindingByCodeVariables>;
export function findFamilyBindingByCode(dc: DataConnect, vars: FindFamilyBindingByCodeVariables, options?: ExecuteQueryOptions): QueryPromise<FindFamilyBindingByCodeData, FindFamilyBindingByCodeVariables>;

interface GetFamilyMessagesRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetFamilyMessagesVariables): QueryRef<GetFamilyMessagesData, GetFamilyMessagesVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetFamilyMessagesVariables): QueryRef<GetFamilyMessagesData, GetFamilyMessagesVariables>;
  operationName: string;
}
export const getFamilyMessagesRef: GetFamilyMessagesRef;

export function getFamilyMessages(vars: GetFamilyMessagesVariables, options?: ExecuteQueryOptions): QueryPromise<GetFamilyMessagesData, GetFamilyMessagesVariables>;
export function getFamilyMessages(dc: DataConnect, vars: GetFamilyMessagesVariables, options?: ExecuteQueryOptions): QueryPromise<GetFamilyMessagesData, GetFamilyMessagesVariables>;

interface GetPatientVitalSignsRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetPatientVitalSignsVariables): QueryRef<GetPatientVitalSignsData, GetPatientVitalSignsVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetPatientVitalSignsVariables): QueryRef<GetPatientVitalSignsData, GetPatientVitalSignsVariables>;
  operationName: string;
}
export const getPatientVitalSignsRef: GetPatientVitalSignsRef;

export function getPatientVitalSigns(vars: GetPatientVitalSignsVariables, options?: ExecuteQueryOptions): QueryPromise<GetPatientVitalSignsData, GetPatientVitalSignsVariables>;
export function getPatientVitalSigns(dc: DataConnect, vars: GetPatientVitalSignsVariables, options?: ExecuteQueryOptions): QueryPromise<GetPatientVitalSignsData, GetPatientVitalSignsVariables>;

interface GetPatientProfileRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetPatientProfileVariables): QueryRef<GetPatientProfileData, GetPatientProfileVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetPatientProfileVariables): QueryRef<GetPatientProfileData, GetPatientProfileVariables>;
  operationName: string;
}
export const getPatientProfileRef: GetPatientProfileRef;

export function getPatientProfile(vars: GetPatientProfileVariables, options?: ExecuteQueryOptions): QueryPromise<GetPatientProfileData, GetPatientProfileVariables>;
export function getPatientProfile(dc: DataConnect, vars: GetPatientProfileVariables, options?: ExecuteQueryOptions): QueryPromise<GetPatientProfileData, GetPatientProfileVariables>;

