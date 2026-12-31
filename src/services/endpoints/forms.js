import { apiGetAll, postRecord, putRecord } from "../api.js";
import {
  createFormPayload,
  mapForm,
  updateFormPayload,
} from "../mappers/forms.js";

export async function listForms() {
  return (await apiGetAll("RegisterForm/GetAll")).map(mapForm);
}

// The registered rows of one type, "Form" or "Report", in as few pages as
// possible. The type is checked here too, for a server that ignores `formType`.
export async function listFormsOf(formType) {
  return (await apiGetAll("RegisterForm/GetAll", 100, { formType }))
    .map(mapForm)
    .filter((row) => row.Type === formType);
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
