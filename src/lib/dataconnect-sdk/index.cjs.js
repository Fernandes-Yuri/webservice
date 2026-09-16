const { queryRef, executeQuery, validateArgsWithOptions, mutationRef, executeMutation, validateArgs } = require('firebase/data-connect');

const connectorConfig = {
  connector: 'default',
  service: 'braga-saude-service',
  location: 'us-east4'
};
exports.connectorConfig = connectorConfig;

const upsertProfileRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'UpsertProfile', inputVars);
}
upsertProfileRef.operationName = 'UpsertProfile';
exports.upsertProfileRef = upsertProfileRef;

exports.upsertProfile = function upsertProfile(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(upsertProfileRef(dcInstance, inputVars));
}
;

const createVitalSignRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'CreateVitalSign', inputVars);
}
createVitalSignRef.operationName = 'CreateVitalSign';
exports.createVitalSignRef = createVitalSignRef;

exports.createVitalSign = function createVitalSign(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(createVitalSignRef(dcInstance, inputVars));
}
;

const createMedicationRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'CreateMedication', inputVars);
}
createMedicationRef.operationName = 'CreateMedication';
exports.createMedicationRef = createMedicationRef;

exports.createMedication = function createMedication(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(createMedicationRef(dcInstance, inputVars));
}
;

const logMedicationTakenRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'LogMedicationTaken', inputVars);
}
logMedicationTakenRef.operationName = 'LogMedicationTaken';
exports.logMedicationTakenRef = logMedicationTakenRef;

exports.logMedicationTaken = function logMedicationTaken(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(logMedicationTakenRef(dcInstance, inputVars));
}
;

const createExamRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'CreateExam', inputVars);
}
createExamRef.operationName = 'CreateExam';
exports.createExamRef = createExamRef;

exports.createExam = function createExam(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(createExamRef(dcInstance, inputVars));
}
;

const createExamItemRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'CreateExamItem', inputVars);
}
createExamItemRef.operationName = 'CreateExamItem';
exports.createExamItemRef = createExamItemRef;

exports.createExamItem = function createExamItem(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(createExamItemRef(dcInstance, inputVars));
}
;

const updateExamItemRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'UpdateExamItem', inputVars);
}
updateExamItemRef.operationName = 'UpdateExamItem';
exports.updateExamItemRef = updateExamItemRef;

exports.updateExamItem = function updateExamItem(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(updateExamItemRef(dcInstance, inputVars));
}
;

const upsertExamItemRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'UpsertExamItem', inputVars);
}
upsertExamItemRef.operationName = 'UpsertExamItem';
exports.upsertExamItemRef = upsertExamItemRef;

exports.upsertExamItem = function upsertExamItem(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(upsertExamItemRef(dcInstance, inputVars));
}
;

const upsertDailyMetricRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'UpsertDailyMetric', inputVars);
}
upsertDailyMetricRef.operationName = 'UpsertDailyMetric';
exports.upsertDailyMetricRef = upsertDailyMetricRef;

exports.upsertDailyMetric = function upsertDailyMetric(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(upsertDailyMetricRef(dcInstance, inputVars));
}
;

const createFeedbackRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'CreateFeedback', inputVars);
}
createFeedbackRef.operationName = 'CreateFeedback';
exports.createFeedbackRef = createFeedbackRef;

exports.createFeedback = function createFeedback(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(createFeedbackRef(dcInstance, inputVars));
}
;

const updateProfileGamificationRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'UpdateProfileGamification', inputVars);
}
updateProfileGamificationRef.operationName = 'UpdateProfileGamification';
exports.updateProfileGamificationRef = updateProfileGamificationRef;

exports.updateProfileGamification = function updateProfileGamification(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(updateProfileGamificationRef(dcInstance, inputVars));
}
;

const createLeagueCycleRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'CreateLeagueCycle', inputVars);
}
createLeagueCycleRef.operationName = 'CreateLeagueCycle';
exports.createLeagueCycleRef = createLeagueCycleRef;

exports.createLeagueCycle = function createLeagueCycle(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(createLeagueCycleRef(dcInstance, inputVars));
}
;

const joinLeagueCycleRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'JoinLeagueCycle', inputVars);
}
joinLeagueCycleRef.operationName = 'JoinLeagueCycle';
exports.joinLeagueCycleRef = joinLeagueCycleRef;

exports.joinLeagueCycle = function joinLeagueCycle(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(joinLeagueCycleRef(dcInstance, inputVars));
}
;

const updateLeagueMembershipXpRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'UpdateLeagueMembershipXp', inputVars);
}
updateLeagueMembershipXpRef.operationName = 'UpdateLeagueMembershipXp';
exports.updateLeagueMembershipXpRef = updateLeagueMembershipXpRef;

exports.updateLeagueMembershipXp = function updateLeagueMembershipXp(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(updateLeagueMembershipXpRef(dcInstance, inputVars));
}
;

const updateLeagueMembershipOutcomeRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'UpdateLeagueMembershipOutcome', inputVars);
}
updateLeagueMembershipOutcomeRef.operationName = 'UpdateLeagueMembershipOutcome';
exports.updateLeagueMembershipOutcomeRef = updateLeagueMembershipOutcomeRef;

exports.updateLeagueMembershipOutcome = function updateLeagueMembershipOutcome(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(updateLeagueMembershipOutcomeRef(dcInstance, inputVars));
}
;

const closeLeagueCycleRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'CloseLeagueCycle', inputVars);
}
closeLeagueCycleRef.operationName = 'CloseLeagueCycle';
exports.closeLeagueCycleRef = closeLeagueCycleRef;

exports.closeLeagueCycle = function closeLeagueCycle(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(closeLeagueCycleRef(dcInstance, inputVars));
}
;

const markCycleAsErrorRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'MarkCycleAsError', inputVars);
}
markCycleAsErrorRef.operationName = 'MarkCycleAsError';
exports.markCycleAsErrorRef = markCycleAsErrorRef;

exports.markCycleAsError = function markCycleAsError(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(markCycleAsErrorRef(dcInstance, inputVars));
}
;

const incrementUserXpRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'IncrementUserXp', inputVars);
}
incrementUserXpRef.operationName = 'IncrementUserXp';
exports.incrementUserXpRef = incrementUserXpRef;

exports.incrementUserXp = function incrementUserXp(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(incrementUserXpRef(dcInstance, inputVars));
}
;

const createSocialPostRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'CreateSocialPost', inputVars);
}
createSocialPostRef.operationName = 'CreateSocialPost';
exports.createSocialPostRef = createSocialPostRef;

exports.createSocialPost = function createSocialPost(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(createSocialPostRef(dcInstance, inputVars));
}
;

const reactToPostRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'ReactToPost', inputVars);
}
reactToPostRef.operationName = 'ReactToPost';
exports.reactToPostRef = reactToPostRef;

exports.reactToPost = function reactToPost(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(reactToPostRef(dcInstance, inputVars));
}
;

const removePostReactionRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'RemovePostReaction', inputVars);
}
removePostReactionRef.operationName = 'RemovePostReaction';
exports.removePostReactionRef = removePostReactionRef;

exports.removePostReaction = function removePostReaction(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(removePostReactionRef(dcInstance, inputVars));
}
;

const createFamilyBindingRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'CreateFamilyBinding', inputVars);
}
createFamilyBindingRef.operationName = 'CreateFamilyBinding';
exports.createFamilyBindingRef = createFamilyBindingRef;

exports.createFamilyBinding = function createFamilyBinding(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(createFamilyBindingRef(dcInstance, inputVars));
}
;

const acceptFamilyBindingRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'AcceptFamilyBinding', inputVars);
}
acceptFamilyBindingRef.operationName = 'AcceptFamilyBinding';
exports.acceptFamilyBindingRef = acceptFamilyBindingRef;

exports.acceptFamilyBinding = function acceptFamilyBinding(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(acceptFamilyBindingRef(dcInstance, inputVars));
}
;

const revokeFamilyBindingRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'RevokeFamilyBinding', inputVars);
}
revokeFamilyBindingRef.operationName = 'RevokeFamilyBinding';
exports.revokeFamilyBindingRef = revokeFamilyBindingRef;

exports.revokeFamilyBinding = function revokeFamilyBinding(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(revokeFamilyBindingRef(dcInstance, inputVars));
}
;

const createFamilyMessageRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'CreateFamilyMessage', inputVars);
}
createFamilyMessageRef.operationName = 'CreateFamilyMessage';
exports.createFamilyMessageRef = createFamilyMessageRef;

exports.createFamilyMessage = function createFamilyMessage(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(createFamilyMessageRef(dcInstance, inputVars));
}
;

const markFamilyMessageAsReadRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'MarkFamilyMessageAsRead', inputVars);
}
markFamilyMessageAsReadRef.operationName = 'MarkFamilyMessageAsRead';
exports.markFamilyMessageAsReadRef = markFamilyMessageAsReadRef;

exports.markFamilyMessageAsRead = function markFamilyMessageAsRead(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(markFamilyMessageAsReadRef(dcInstance, inputVars));
}
;

const deleteUserFeedbacksRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'DeleteUserFeedbacks', inputVars);
}
deleteUserFeedbacksRef.operationName = 'DeleteUserFeedbacks';
exports.deleteUserFeedbacksRef = deleteUserFeedbacksRef;

exports.deleteUserFeedbacks = function deleteUserFeedbacks(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(deleteUserFeedbacksRef(dcInstance, inputVars));
}
;

const deleteFamilyBindingsByUserIdRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'DeleteFamilyBindingsByUserId', inputVars);
}
deleteFamilyBindingsByUserIdRef.operationName = 'DeleteFamilyBindingsByUserId';
exports.deleteFamilyBindingsByUserIdRef = deleteFamilyBindingsByUserIdRef;

exports.deleteFamilyBindingsByUserId = function deleteFamilyBindingsByUserId(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(deleteFamilyBindingsByUserIdRef(dcInstance, inputVars));
}
;

const deleteProfileRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'DeleteProfile', inputVars);
}
deleteProfileRef.operationName = 'DeleteProfile';
exports.deleteProfileRef = deleteProfileRef;

exports.deleteProfile = function deleteProfile(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(deleteProfileRef(dcInstance, inputVars));
}
;

const logUserDeletionRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'LogUserDeletion', inputVars);
}
logUserDeletionRef.operationName = 'LogUserDeletion';
exports.logUserDeletionRef = logUserDeletionRef;

exports.logUserDeletion = function logUserDeletion(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(logUserDeletionRef(dcInstance, inputVars));
}
;

const getExamsByUserRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetExamsByUser', inputVars);
}
getExamsByUserRef.operationName = 'GetExamsByUser';
exports.getExamsByUserRef = getExamsByUserRef;

exports.getExamsByUser = function getExamsByUser(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getExamsByUserRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getExamItemsByUserRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetExamItemsByUser', inputVars);
}
getExamItemsByUserRef.operationName = 'GetExamItemsByUser';
exports.getExamItemsByUserRef = getExamItemsByUserRef;

exports.getExamItemsByUser = function getExamItemsByUser(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getExamItemsByUserRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getProfileRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetProfile', inputVars);
}
getProfileRef.operationName = 'GetProfile';
exports.getProfileRef = getProfileRef;

exports.getProfile = function getProfile(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getProfileRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getVitalSignsRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetVitalSigns', inputVars);
}
getVitalSignsRef.operationName = 'GetVitalSigns';
exports.getVitalSignsRef = getVitalSignsRef;

exports.getVitalSigns = function getVitalSigns(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getVitalSignsRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getMedicationsRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMedications', inputVars);
}
getMedicationsRef.operationName = 'GetMedications';
exports.getMedicationsRef = getMedicationsRef;

exports.getMedications = function getMedications(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getMedicationsRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getMedicationLogsTodayRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMedicationLogsToday', inputVars);
}
getMedicationLogsTodayRef.operationName = 'GetMedicationLogsToday';
exports.getMedicationLogsTodayRef = getMedicationLogsTodayRef;

exports.getMedicationLogsToday = function getMedicationLogsToday(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getMedicationLogsTodayRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getExamsRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetExams', inputVars);
}
getExamsRef.operationName = 'GetExams';
exports.getExamsRef = getExamsRef;

exports.getExams = function getExams(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getExamsRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getClinicalReferencesRef = (dc) => {
  const { dc: dcInstance} = validateArgs(connectorConfig, dc, undefined);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetClinicalReferences');
}
getClinicalReferencesRef.operationName = 'GetClinicalReferences';
exports.getClinicalReferencesRef = getClinicalReferencesRef;

exports.getClinicalReferences = function getClinicalReferences(dcOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrOptions, options, undefined,false, false);
  return executeQuery(getClinicalReferencesRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getFeedbacksRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetFeedbacks', inputVars);
}
getFeedbacksRef.operationName = 'GetFeedbacks';
exports.getFeedbacksRef = getFeedbacksRef;

exports.getFeedbacks = function getFeedbacks(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getFeedbacksRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getDailyMetricsRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetDailyMetrics', inputVars);
}
getDailyMetricsRef.operationName = 'GetDailyMetrics';
exports.getDailyMetricsRef = getDailyMetricsRef;

exports.getDailyMetrics = function getDailyMetrics(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getDailyMetricsRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getMyLeagueRankingRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyLeagueRanking', inputVars);
}
getMyLeagueRankingRef.operationName = 'GetMyLeagueRanking';
exports.getMyLeagueRankingRef = getMyLeagueRankingRef;

exports.getMyLeagueRanking = function getMyLeagueRanking(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getMyLeagueRankingRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getMyLeagueMembershipRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyLeagueMembership', inputVars);
}
getMyLeagueMembershipRef.operationName = 'GetMyLeagueMembership';
exports.getMyLeagueMembershipRef = getMyLeagueMembershipRef;

exports.getMyLeagueMembership = function getMyLeagueMembership(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getMyLeagueMembershipRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getActiveLeagueCycleRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetActiveLeagueCycle', inputVars);
}
getActiveLeagueCycleRef.operationName = 'GetActiveLeagueCycle';
exports.getActiveLeagueCycleRef = getActiveLeagueCycleRef;

exports.getActiveLeagueCycle = function getActiveLeagueCycle(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getActiveLeagueCycleRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getActiveLeagueCyclesRef = (dc) => {
  const { dc: dcInstance} = validateArgs(connectorConfig, dc, undefined);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetActiveLeagueCycles');
}
getActiveLeagueCyclesRef.operationName = 'GetActiveLeagueCycles';
exports.getActiveLeagueCyclesRef = getActiveLeagueCyclesRef;

exports.getActiveLeagueCycles = function getActiveLeagueCycles(dcOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrOptions, options, undefined,false, false);
  return executeQuery(getActiveLeagueCyclesRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getActiveCyclesGroupedByLevelRef = (dc) => {
  const { dc: dcInstance} = validateArgs(connectorConfig, dc, undefined);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetActiveCyclesGroupedByLevel');
}
getActiveCyclesGroupedByLevelRef.operationName = 'GetActiveCyclesGroupedByLevel';
exports.getActiveCyclesGroupedByLevelRef = getActiveCyclesGroupedByLevelRef;

exports.getActiveCyclesGroupedByLevel = function getActiveCyclesGroupedByLevel(dcOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrOptions, options, undefined,false, false);
  return executeQuery(getActiveCyclesGroupedByLevelRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getRankedMembershipsRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetRankedMemberships', inputVars);
}
getRankedMembershipsRef.operationName = 'GetRankedMemberships';
exports.getRankedMembershipsRef = getRankedMembershipsRef;

exports.getRankedMemberships = function getRankedMemberships(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getRankedMembershipsRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getLeagueMembershipsByCycleRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetLeagueMembershipsByCycle', inputVars);
}
getLeagueMembershipsByCycleRef.operationName = 'GetLeagueMembershipsByCycle';
exports.getLeagueMembershipsByCycleRef = getLeagueMembershipsByCycleRef;

exports.getLeagueMembershipsByCycle = function getLeagueMembershipsByCycle(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getLeagueMembershipsByCycleRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getGlobalFeedRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetGlobalFeed', inputVars);
}
getGlobalFeedRef.operationName = 'GetGlobalFeed';
exports.getGlobalFeedRef = getGlobalFeedRef;

exports.getGlobalFeed = function getGlobalFeed(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getGlobalFeedRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getPostReactionsRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetPostReactions', inputVars);
}
getPostReactionsRef.operationName = 'GetPostReactions';
exports.getPostReactionsRef = getPostReactionsRef;

exports.getPostReactions = function getPostReactions(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getPostReactionsRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getFamilyBindingsForPatientRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetFamilyBindingsForPatient', inputVars);
}
getFamilyBindingsForPatientRef.operationName = 'GetFamilyBindingsForPatient';
exports.getFamilyBindingsForPatientRef = getFamilyBindingsForPatientRef;

exports.getFamilyBindingsForPatient = function getFamilyBindingsForPatient(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getFamilyBindingsForPatientRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getFamilyBindingsForCaregiverRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetFamilyBindingsForCaregiver', inputVars);
}
getFamilyBindingsForCaregiverRef.operationName = 'GetFamilyBindingsForCaregiver';
exports.getFamilyBindingsForCaregiverRef = getFamilyBindingsForCaregiverRef;

exports.getFamilyBindingsForCaregiver = function getFamilyBindingsForCaregiver(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getFamilyBindingsForCaregiverRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const findFamilyBindingByCodeRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'FindFamilyBindingByCode', inputVars);
}
findFamilyBindingByCodeRef.operationName = 'FindFamilyBindingByCode';
exports.findFamilyBindingByCodeRef = findFamilyBindingByCodeRef;

exports.findFamilyBindingByCode = function findFamilyBindingByCode(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(findFamilyBindingByCodeRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getFamilyMessagesRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetFamilyMessages', inputVars);
}
getFamilyMessagesRef.operationName = 'GetFamilyMessages';
exports.getFamilyMessagesRef = getFamilyMessagesRef;

exports.getFamilyMessages = function getFamilyMessages(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getFamilyMessagesRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getPatientVitalSignsRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetPatientVitalSigns', inputVars);
}
getPatientVitalSignsRef.operationName = 'GetPatientVitalSigns';
exports.getPatientVitalSignsRef = getPatientVitalSignsRef;

exports.getPatientVitalSigns = function getPatientVitalSigns(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getPatientVitalSignsRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getPatientProfileRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetPatientProfile', inputVars);
}
getPatientProfileRef.operationName = 'GetPatientProfile';
exports.getPatientProfileRef = getPatientProfileRef;

exports.getPatientProfile = function getPatientProfile(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getPatientProfileRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;
