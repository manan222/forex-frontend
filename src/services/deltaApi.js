import {
  apiGet,
  apiGetAll,
  apiPost,
  apiPut,
  pageOf,
  unwrap,
} from "./api.js";
import {
  bankPayload,
  formPayload,
  mapBank,
  mapForm,
  mapUser,
  createUserPayload,
  updateUserPayload,
} from "./mappers.js";

export async function signInRequest(username, password) {
  return unwrap(
    await apiPost("Login/SignIn", { username, password }),
  );
}

export async function currentUserRequest() {
  return unwrap(await apiGet("Login/CurrentUser"));
}

export async function signOutRequest() {
  try {
    await apiPost("Login/SignOut");
  } catch (err) {
    if (err.status !== 401) throw err;
  }
}

export async function listUsers() {
  return (await apiGetAll("UsersController/GetAll")).map(mapUser);
}

// Users listing: GET UsersController/GetAll?pageNumber=&pageSize=
export async function listUsersPage({ pageNumber = 1, pageSize = 2 } = {}) {
  const page = pageOf(
    await apiGet("UsersController/GetAll", { pageNumber, pageSize }),
    pageNumber,
    pageSize,
  );
  return {
    users: page.rows.map(mapUser),
    totalRecords: page.totalRecords,
    pageNumber: page.pageNumber,
    pageSize: page.pageSize,
    totalPages: page.totalPages,
  };
}

export async function getUser(id) {
  return mapUser(unwrap(await apiGet("UsersController/GetById/" + id)));
}

export async function createUser(user, data) {
  return unwrap(
    await apiPost("UsersController/Create", createUserPayload(user, data)),
  );
}

// Edit user: PUT UsersController/UpdateById/${id}
export async function updateUser(user, data) {
  return unwrap(
    await apiPut(
      "UsersController/UpdateById/" + user.id,
      updateUserPayload(user, data),
    ),
  );
}

export async function listBanks() {
  return (await apiGetAll("BankMaster/GetAll")).map(mapBank);
}

export async function getBank(id) {
  return mapBank(unwrap(await apiGet("BankMaster/GetById/" + id)));
}

export async function createBank(bank, userId) {
  return unwrap(
    await apiPost("BankMaster/Create", bankPayload(bank, userId), { userId }),
  );
}

export async function updateBank(bank, userId) {
  return unwrap(
    await apiPut(
      "BankMaster/UpdateById/" + bank.id,
      bankPayload(bank, userId),
      { userId },
    ),
  );
}

export async function listForms() {
  return (await apiGetAll("RegisterForm/GetAll")).map(mapForm);
}

export async function getForm(id) {
  return mapForm(unwrap(await apiGet("RegisterForm/GetById/" + id)));
}

export async function createForm(form, userId) {
  return unwrap(
    await apiPost("RegisterForm/Create", formPayload(form, userId)),
  );
}

export async function updateForm(form, userId) {
  return unwrap(
    await apiPut("RegisterForm/UpdateById/" + form.id, formPayload(form, userId)),
  );
}

export async function loadMasters() {
  const [Users, Banks, forms] = await Promise.all([
    listUsers(),
    listBanks(),
    listForms(),
  ]);
  return { Users, Banks, forms };
}
