import React, { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { useApp } from "../../app/AppContext.js";
import { listNames, markLookupRows } from "../../commonFunctions/lists.js";
import { sameText } from "../../commonFunctions/text.js";
import { saveLookupList } from "../../services/deltaApi.js";
import { notifyError } from "../../components/notify.js";
import { PageHeading } from "../../components/PageHeading.jsx";
import { ListNames } from "./components/ListNames.jsx";
import { ListValues } from "./components/ListValues.jsx";
import { exportLists } from "./valueRules.js";

const form = "Lists of values";

// Pick a list on the left, manage its dropdown values on the right.
export function ListsOfValuesContainer() {
  const app = useApp();
  const { api, data, title, loading, catalogs } = app;
  const can = (right) => app.can(form, right);
  const [picked, setPicked] = useState(null),
    [created, setCreated] = useState(""), // List added on this visit.
    [reading, setReading] = useState(false);

  const saved = listNames(data);
  // A new demo list has no rows, so it is not saved until its first value is.
  const names =
    created && !saved.some((name) => sameText(name, created))
      ? [...saved, created]
      : saved;
  const list = names.includes(picked) ? picked : names[0];

  // Read the values of a server list when it is opened.
  useEffect(() => {
    if (!api || loading || !list) return;
    let live = true;
    setReading(true);
    catalogs
      .openLookup(list)
      .catch((err) => notifyError(err.message))
      .finally(() => live && setReading(false));
    return () => {
      live = false;
    };
  }, [api, loading, list]);

  // `rows` holds the values of every list. Only `name` has changed. `usedBy` is
  // the page chosen for a new list.
  async function save(rows, message, name, usedBy) {
    const isList = (row) => sameText(row.List, name);
    let changes = {
      [form]: markLookupRows(rows),
      ...(usedBy ? { listUses: { ...data.listUses, [name]: usedBy } } : {}),
    };
    if (api) {
      const result = await saveLookupList(
        name,
        rows.filter(isList),
        data,
        app.userId,
        usedBy,
      );
      changes = {
        [form]: markLookupRows([
          ...rows.filter((row) => !isList(row)),
          ...result.rows,
        ]),
        Lookups: [
          result.header,
          ...(data.Lookups || []).filter((row) => !sameText(row.code, name)),
        ],
      };
    }
    app.update(changes, message, true);
  }
  async function create(name, usedBy) {
    await save(data[form] || [], name + " list created", name, usedBy);
    setCreated(name);
    setPicked(name);
  }
  return (
    <>
      <PageHeading title={title} />
      <div className="coa lov">
        <div className="coa-bar">
          <p>
            Values appear in dropdowns in this order. Switched-off values stay
            on existing records. System values are used by posting rules.
          </p>
          {can("Export") && (
            <button
              type="button"
              className="outline"
              onClick={() => exportLists(data, names)}
            >
              <Download />
              Export CSV
            </button>
          )}
        </div>
        <div className="lov-panels">
          <ListNames
            data={data}
            names={names}
            selected={list}
            busy={loading}
            onChoose={setPicked}
            onCreate={can("Create") ? create : null}
          />
          {list && (
            <ListValues
              key={list}
              data={data}
              list={list}
              isNew={list === created}
              busy={loading || reading}
              can={can}
              onSave={(rows, message) => save(rows, message, list)}
            />
          )}
        </div>
      </div>
    </>
  );
}
