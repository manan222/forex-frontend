import { apiGet, unwrap } from "../api.js";
import { asList } from "../mappers/shared.js";
import { mapRoleReport } from "../mappers/roles.js";
import { listRows } from "./shared.js";

// GetUserReports is undescribed in Swagger, so likely list keys are read too.
function reportRows(payload) {
  const listed = listRows(payload);
  if (listed.length) return listed;
  const body = unwrap(payload);
  return (
    asList(body?.reports) ||
    asList(body?.Reports) ||
    asList(body?.userReports) ||
    asList(payload?.reports) ||
    []
  );
}

// Reports granted to the signed-in user.
export async function listUserReports() {
  return reportRows(await apiGet("GenericList/GetUserReports"))
    .map((row) =>
      mapRoleReport(typeof row === "string" ? { reportName: row } : row),
    )
    .filter((row) => row.Report && row.Status !== "Inactive");
}
