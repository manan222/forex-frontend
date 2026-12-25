import React from "react";
import { useApp, usePageData } from "../../app/AppContext.js";
import { replaceRecord } from "../../app/records.js";
import { setPassword } from "../../services/auth.js";
import {
  createUser,
  createdId,
  getUser,
  listRoles,
  listUsers,
  updateUser,
} from "../../services/deltaApi.js";
import { mergeRoles } from "../../services/mappers.js";
import { AddButton } from "../../components/AddButton.jsx";
import { PageHeading } from "../../components/PageHeading.jsx";
import { UserForm } from "./components/UserForm.jsx";
import { UserList } from "./components/UserList.jsx";
import { linkRoles } from "./userRules.js";

export function UsersContainer() {
  const app = useApp();
  const { api, title, can, load, modal, show, close } = app;
  const data = usePageData("Users");
  const opened = modal?.row;

  // Roles to choose from, and the Status list.
  async function loadChoices() {
    if (!api) return [];
    const [roles] = await Promise.all([
      listRoles(),
      app.catalogs.lookups(["Status"]),
    ]);
    app.patch((current) => ({ Roles: mergeRoles(current.Roles, roles) }));
    return roles;
  }
  async function create() {
    const roles = await load(loadChoices, { title: "Add user", wide: true });
    if (roles) show({ row: {} });
  }
  async function edit(user) {
    const row = await load(
      async () => {
        if (!api || !user.id) return user;
        const [remote, roles] = await Promise.all([
          getUser(user.id),
          loadChoices(),
        ]);
        const assigned = remote.Roles?.length ? remote.Roles : user.Roles || [];
        return {
          ...user,
          ...remote,
          id: remote.id || user.id,
          Username: remote.Username || user.Username,
          Roles: linkRoles(assigned, roles),
        };
      },
      { title: "Edit user · " + user.Username, wide: true },
    );
    if (row) show({ row });
  }

  async function saveRemote(user) {
    const payload = { ...user, userId: app.userId };
    if (opened.id) {
      await updateUser({ ...payload, id: opened.id }, data);
      return opened.id;
    }
    const id = createdId(await createUser(payload, data));
    if (id) return id;
    // Some responses carry no id. Read it back from the list.
    const name = user.Username.toLowerCase();
    return (await listUsers()).find(
      (row) => row.Username?.toLowerCase() === name,
    )?.id;
  }
  async function save(user) {
    // The password itself is never stored in this browser. The demo keeps a
    // salted hash; in a server session only the server receives it.
    const { Password, ...record } = user;
    if (api) record.id = await saveRemote(user);
    else if (Password) Object.assign(record, setPassword(Password));
    const Users = replaceRecord(data.Users, opened, record);
    if (api) app.setList("Users", Users);
    app.update({ Users }, "User " + user.Username + " saved");
  }
  return (
    <>
      <PageHeading title={title}>
        {can("Users", "Create") && (
          <AddButton onClick={create}>Add user</AddButton>
        )}
      </PageHeading>
      <UserList
        users={data.Users}
        busy={app.loading}
        onEdit={can("Users", "Edit") ? edit : null}
      />
      {opened && (
        <UserForm row={opened} data={data} save={save} close={close} />
      )}
    </>
  );
}
