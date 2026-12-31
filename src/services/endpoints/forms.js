import { apiGetAll, postRecord, putRecord } from "../api.js";
import {
  createFormPayload,
  mapForm,
  updateFormPayload,
} from "../mappers/forms.js";

// The registered rows of one type, "Form" or "Report", in as few pages as
// possible. The type is checked here too, for a server that ignores `formType`.
export async function listFormsOf(formType) {
  return (await apiGetAll("RegisterForm/GetAll", 100, { formType }))
    .map(mapForm)
    .filter((row) => row.Type === formType);
}

// Forms and reports in one list, one request for each. When one of them fails, the
// reason goes to `onError` and the other still shows.
export async function listForms(onError) {
  const lists = await Promise.allSettled(["Form", "Report"].map(listFormsOf));
  const failed = lists.filter(({ status }) => status === "rejected");
  const expired = failed.find(({ reason }) => reason.status === 401);
  if (expired || failed.length === lists.length)
    throw (expired || failed[0]).reason;
  failed.forEach(({ reason }) => onError(reason));
  return lists.flatMap(({ value }) => value || []);
}

export async function createForm(form, userId) {
  return postRecord("RegisterForm/Create", createFormPayload(form, userId));
}

export async function updateForm(form, userId) {
  return putRecord(
    "RegisterForm/UpdateById/" + form.id,
    updateFormPayload({ ...form, id: form.id }, userId),
  );
}
