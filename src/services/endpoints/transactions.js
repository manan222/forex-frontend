import { apiGet } from "../api.js";
import { mapTransaction } from "../mappers/transactions.js";
import { listRows, statusParam } from "./shared.js";

// Every transaction of one status, or of every status without one, in one
// request. Swagger lists no paging, so more pages are read only when the answer
// says it has them.
export async function listTransactions(status) {
  const path = "Transactions/GetAll";
  const query = { status: statusParam(status) };
  const first = await apiGet(path, query);
  const answers = [first];
  for (let page = 2; page <= (Number(first?.totalPages) || 1); page++)
    answers.push(
      await apiGet(path, {
        ...query,
        pageNumber: page,
        pageSize: first.pageSize,
      }),
    );
  // The server was asked for these three statuses, so a row without one has it.
  const asked = query.status === "all" ? "" : status;
  return answers.flatMap(listRows).map((row) => mapTransaction(row, asked));
}
