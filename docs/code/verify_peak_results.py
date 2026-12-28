"""Audit every raw record against the paired estimates and full metric summaries."""
import csv
import gzip
import numpy as np
from peak_study import OUT, POLICIES, comparison
from peak_engine import METRICS

def read(name,keys):
    with (OUT/name).open(encoding="utf-8-sig") as f:
        return {tuple(row[k] for k in keys):row for row in csv.DictReader(f)}

def main():
    summaries = read("summary.csv",["name","policy"])
    pairs = read("comparisons.csv",["name","base","policy"])
    configs = read("scenarios.csv",["name"])
    seen = set()
    count = 0
    with gzip.open(OUT/"raw.csv.gz","rt",encoding="utf-8",newline="") as f:
        rows = csv.reader(f)
        assert next(rows)==["name","hour","policy",*METRICS]
        for first in rows:
            name = first[0]
            assert name not in seen
            seen.add(name)
            n = int(configs[name,]["reps"])
            result = np.empty((3,n,len(METRICS)))
            for i,policy in enumerate(POLICIES):
                for h in range(n):
                    row = first if i==0 and h==0 else next(rows)
                    assert row[:3]==[name,str(h+1),policy]
                    result[i,h] = row[3:]
                    count += 1
                s = summaries[name,policy]
                for values,suffix in ((result[i].mean(axis=0),""),(result[i].std(axis=0,ddof=1),"_sd")):
                    np.testing.assert_allclose(values,[float(s[k+suffix]) for k in METRICS],atol=1e-10)
            for i,j in ((0,1),(0,2),(1,2)):
                p = pairs[name,POLICIES[i],POLICIES[j]]
                for key,v in comparison(result[i,:,0],result[j,:,0]).items():
                    if isinstance(v,str):
                        assert p[key]==v
                    elif v is not None:
                        np.testing.assert_allclose(v,float(p[key]),atol=1e-10)
    assert len(seen)==len(configs) and len(pairs)==len(summaries)==3*len(seen)
    print(f"Verified {count} raw rows, {len(summaries)} summaries, {len(pairs)} comparisons.")

if __name__=="__main__":
    main()

