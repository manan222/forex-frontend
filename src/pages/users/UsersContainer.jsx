import React from "react";
import { useApp, usePageData } from "../../app/AppContext.js";
import { detailsOr, orElse, requireDetails } from "../../app/hooks/optional.js";
import { useRecordForm } from "../../app/hooks/useRecordForm.js";
import { sameText } from "../../commonFunctions/text.js";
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
  const { api, title, can, modal, close } = app;
  const data = usePageData("Users");
  const form = useRecordForm("Users");
  const opened = modal?.row;

  // Roles to choose from, and the Status list.
  async function loadChoices() {
    if (!api) return [];
    const [roles] = await Promise.all([
      orElse(listRoles(), null),
      app.catalogs.lookups(["Status"]),
    ]);
    if (!roles) return app.latest.current.Roles;
    app.patch((current) => ({ Roles: mergeRoles(current.Roles, roles) }));
    return roles;
  }
  const create = () =>
    form.open("Add user", async () => {
      await loadChoices();
      return {};
    });
  const edit = (user) =>
    form.open("Edit user · " + user.Username, async () => {
      if (!api || !user.id) return user;
      const [remote, roles] = await Promise.all([
        // Without the assigned roles, saving would take them away.
        detailsOr(getUser(user.id), user, !!user.Roles?.length),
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
    });

  async function saveRemote(user) {
    const payload = { ...user, userId: app.userId };
    if (opened.id) {
      await updateUser({ ...payload, id: opened.id }, data);
      return opened.id;
    }
    const id = createdId(await createUser(payload, data));
    if (id) return id;
    // Some responses carry no id. Read it back from the list.
    return (await listUsers()).find((row) =>
      sameText(row.Username, user.Username),
    )?.id;
  }
  async function save(user) {
    requireDetails(opened);
    // The password itself is never stored in this browser. The demo keeps a
    // salted hash; in a server session only the server receives it.
    const { Password, ...record } = user;
    if (api) record.id = await saveRemote(user);
    else if (Password) Object.assign(record, setPassword(Password));
    form.store(opened, record, "User " + user.Username + " saved");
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
        demo={!api}
        onEdit={can("Users", "Edit") ? edit : null}
      />
      {opened && (
        <UserForm row={opened} data={data} save={save} close={close} />
      )}
    </>
  );
}
