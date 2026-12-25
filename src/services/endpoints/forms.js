import { apiGetAll, postRecord, putRecord } from "../api.js";
import {
  createFormPayload,
  mapForm,
  updateFormPayload,
} from "../mappers/forms.js";

export async function listForms() {
  return (await apiGetAll("RegisterForm/GetAll")).map(mapForm);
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
