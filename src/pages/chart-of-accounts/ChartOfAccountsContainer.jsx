import React, { useState } from "react";
import { Download, Layers } from "lucide-react";
import { useApp } from "../../app/AppContext.js";
import { detailsOr } from "../../app/hooks/optional.js";
import { mergeAccounts } from "../../app/records.js";
import {
  LEVELS,
  chartOf,
  childrenOf,
  nextCode,
  roots,
} from "../../commonFunctions/chart.js";
import {
  getChartAccount,
  listChartByLevel,
  saveChartAccount,
} from "../../services/deltaApi.js";
import { notifyError, notifySuccess } from "../../components/notify.js";
import { PageHeading } from "../../components/PageHeading.jsx";
import { LevelGrid } from "./components/LevelGrid.jsx";
import { PostingAccounts } from "./components/PostingAccounts.jsx";
import { exportChart } from "./exportChart.js";

const form = "Chart of accounts";

// The lists of levels 1 to 4. Each level shows the accounts under the one
// selected above it. Where nothing was picked, the first account counts.
function levelsOf(data, picked) {
  const levels = [];
  let parent = null;
  for (let level = 1; level < LEVELS; level++) {
    const rows =
      level === 1 ? roots(data) : parent ? childrenOf(data, parent.Code) : [];
    const selected = rows.find((a) => a.Code === picked[level]) || rows[0];
    levels.push({ level, parent, rows, selected });
    parent = selected || null;
  }
  return levels;
}

export function ChartOfAccountsContainer() {
  const app = useApp();
  const { api, data, title, loading } = app;
  const can = (right) => app.can(form, right);
  const [picked, setPicked] = useState({}), // Selected code per level.
    [opened, setOpened] = useState(null), // Level 4 code shown in the dialog.
    [reading, setReading] = useState(false); // Its accounts are loading.
  const find = (code) => chartOf(data).find((account) => account.Code === code);
  const merge = (rows) =>
    app.patch((current) => ({ [form]: mergeAccounts(current[form], rows) }));

  // Select an account and read the accounts below it.
  async function select(level, code) {
    const above = Object.fromEntries(
      Object.entries(picked).filter(([key]) => +key < level),
    );
    setPicked({ ...above, [level]: code });
    const account = find(code);
    if (!api || !account) return;
    try {
      merge(await listChartByLevel(level + 1, account));
    } catch (err) {
      notifyError(err.message);
    }
  }
  async function openPosting(account) {
    setOpened(account.Code);
    setReading(true);
    await select(account.Level, account.Code);
    setReading(false);
  }

  const read = async (account) =>
    api && account.id
      ? detailsOr(getChartAccount(account.id), account)
      : account;
  const save = (parent) => async (edit) => {
    const account = edit.Code
      ? edit
      : {
          Code: nextCode(data, parent),
          Name: edit.Name,
          Nature: parent.Nature,
          Parent: parent.Code,
          Level: parent.Level + 1,
          Status: edit.Status || "Active",
        };
    if (!account.Code)
      throw Error("This level is full under " + parent.Name + ".");
    const message =
      account.Code + " · " + account.Name + (edit.Code ? " updated" : " added");
    if (!api)
      return app.update(
        (current) => ({ [form]: mergeAccounts(current[form], [account]) }),
        message,
        true,
      );
    const saved = await saveChartAccount(account, app.userId);
    merge([saved.Code ? saved : { ...saved, Code: account.Code }]);
    notifySuccess(message);
  };

  const openedAccount = opened && find(opened);
  return (
    <>
      <PageHeading title={title} />
      <div className="coa">
        <div className="coa-bar">
          <p>
            Select an account to see the level below. Level 5 accounts take
            postings; open them from a level 4 row.
          </p>
          {can("Export") && (
            <button
              type="button"
              className="outline"
              onClick={() => exportChart(chartOf(data))}
            >
              <Download />
              Export CSV
            </button>
          )}
        </div>
        <div className="coa-panels">
          {levelsOf(data, picked).map(({ level, parent, rows, selected }) => (
            <section key={level}>
              <LevelGrid
                key={parent?.Code || "root"}
                level={level}
                parent={parent}
                rows={rows}
                selected={selected?.Code}
                can={can}
                busy={loading}
                onSelect={(code) => select(level, code)}
                onSave={save(parent)}
                onRead={read}
                extra={
                  level === LEVELS - 1
                    ? (account) => (
                        <button
                          type="button"
                          className="outline small level5"
                          aria-label={
                            "Open level 5 accounts under " + account.Name
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            openPosting(account);
                          }}
                        >
                          <Layers />
                          Level 5
                          <span className="tab-count">
                            {childrenOf(data, account.Code).length}
                          </span>
                        </button>
                      )
                    : null
                }
              />
            </section>
          ))}
        </div>
        {openedAccount && (
          <PostingAccounts
            parent={openedAccount}
            data={data}
            can={can}
            busy={loading || reading}
            onSave={save(openedAccount)}
            onRead={read}
            close={() => setOpened(null)}
          />
        )}
      </div>
    </>
  );
}
