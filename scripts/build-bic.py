"""Rebuild from the ListBase SQLite release. See public/bic/SOURCE.txt."""
import sys,sqlite3,json,gzip,pathlib
db=sqlite3.connect(pathlib.Path(sys.argv[1]).resolve().as_uri()+'?mode=ro&immutable=1',uri=True)
rows=db.execute("select swift_code,bank,city,branch from swift_codes order by length(swift_code),swift_code").fetchall()
countries=sorted(set(r[0][4:6] for r in rows))
pathlib.Path('src/services/bicRegions.js').write_text('export const regions = '+json.dumps(' '.join(countries))+'.split(" ");\n')
pathlib.Path('public/bic/branches.gz').write_bytes(gzip.compress(json.dumps(rows,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
print(len(rows),len(countries))
