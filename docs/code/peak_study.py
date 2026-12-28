"""Run with python peak_study.py. The independent archival runner is peak.py."""
from dataclasses import dataclass, asdict, replace
from itertools import product
from pathlib import Path
import csv
import gzip
import json
import platform
import sys
import numpy as np
import numba
from peak import BASE, WIDTH, COEF, TRAINS, SETTINGS, COLS, SEED, MIXES
from peak_engine import simulate, METRICS

OUT = Path(__file__).resolve().parent / "peak_results" / "study"
POLICIES = ("off","queue","forecast")
REPS = 500
SEED_NEW = 20261228
THRESHOLD = 5.0

@dataclass(frozen=True)
class Scenario:
    name: str
    group: str
    shares: tuple = (1/3,)*3
    n: int = 180
    capacity: int = 210
    shape: str = "uniform"
    entry: float = .8
    eligibility: float = .4
    late: float = .15
    limit: int = 25
    notice: float = .35
    error: float = 0.
    a: float = 1.
    b: float = 1.
    c: float = 1.
    quality: float = .6
    day: int = 0
    tau: int = 0
    reps: int = REPS
    seed: int = SEED_NEW

    def __post_init__(self):
        if len(self.shares)!=3 or min(self.shares)<0 or abs(sum(self.shares)-1)>1e-10:
            raise ValueError("Invalid population shares")
        if not all(0<=v<=1 for v in (self.entry,self.eligibility,self.late,self.notice,self.error,self.quality)):
            raise ValueError("Invalid probability")
        if min(self.n,self.capacity,self.reps,self.a,self.b,self.c)<=0 or self.limit<0:
            raise ValueError("Invalid scenario")
        if self.shape not in ("uniform","uneven"):
            raise ValueError("Invalid supply profile")

    @property
    def attention(self):
        return self.notice*(1-self.error)

    def rooms(self):
        raw = SETTINGS[self.shape]*self.capacity/210
        result = np.floor(raw).astype(int)
        order = np.argsort(result-raw,kind="stable")
        result[order[:self.capacity-result.sum()]] += 1
        return result

    def weights(self):
        w = COEF.copy()
        w[:,0] *= self.a
        w[:,1] *= self.b
        w[2,2] *= self.c
        return w

def quiet_mix(q):
    return ((1-q)/2,(1-q)/2,q)

def learning(day,tau):
    decay = np.exp(-(day-1)/tau)
    return dict(day=day,tau=tau,notice=.65-.50*decay,error=.2*decay)

def design():
    cases = []
    def add(group,name,**kw):
        cases.append(Scenario(name,group,**kw))
    for n,shape in product((120,180,240),("uniform","uneven")):
        add("reference",f"ref_{n}_{shape}",n=n,shape=shape,reps=160,seed=SEED)
    add("reference","ref_full",capacity=140,reps=160,seed=SEED)
    for day in (1,4,6,11,30):
        add("reference",f"ref_day{day}",**learning(day,5),reps=160,seed=SEED)
    for mix in MIXES:
        add("reference",f"ref_{mix}",shares=tuple(MIXES[mix]),reps=160,seed=722)
    for q in (1/3,.5,.7,.8,.9):
        name = f"q{round(q*100)}"
        add("composition",name,shares=quiet_mix(q))
        for attention in (0,.12,.35,.5,.65,.8):
            add("interaction",f"{name}_m{round(100*attention)}",shares=quiet_mix(q),notice=attention)
    for mix in ("near","exit"):
        add("composition",mix,shares=tuple(MIXES[mix]))
    for q,m in product((1/3,.7),(.5,.75,1,1.25,1.5)):
        add("weights",f"c{m:g}_q{round(100*q)}",shares=quiet_mix(q),c=m)
    for a,b in product((.75,1,1.25),repeat=2):
        add("weights",f"a{a:g}_b{b:g}",a=a,b=b)
    for p in (0,.12,.35,.5,.65,.8):
        add("message",f"m{round(p*100)}",notice=p)
    for notice,error in product((.35,.7), (0,.25,.5,1)):
        add("visibility",f"v{round(100*notice)}_e{round(100*error)}",notice=notice,error=error)
    for tau,day in product((2,5,10),(1,4,6,11,30)):
        add("learning",f"t{tau}_d{day}",**learning(day,tau))
    for n,capacity,shape in product((120,180,240),(140,210,280),("uniform","uneven")):
        add("demand",f"d{n}_{capacity}_{shape}",n=n,capacity=capacity,shape=shape)
    for shape,quality in product(("uniform","uneven"),(0,.3,.6,.9,1)):
        add("quality",f"{shape}_{quality:g}",shape=shape,quality=quality)
    for key,vals in dict(entry=(.5,.65,.8,.9),late=(0,.15,.3,.45),limit=(10,25,40,60),
                         eligibility=(.2,.4,.6,.8)).items():
        for value in vals:
            add("operations",f"{key}_{value:g}",**{key:value})
    grid = product((1/3,.7,.9),(.12,.65),(180,240),(140,210),("uniform","uneven"),(.15,.45),(10,40))
    for i,(q,p,n,cap,shape,late,limit) in enumerate(grid):
        add("combined",f"r{i+1:03}",shares=quiet_mix(q),notice=p,n=n,capacity=cap,shape=shape,
            late=late,limit=limit)
    assert len({c.name for c in cases})==len(cases)
    return cases

def inputs(c):
    rng = np.random.default_rng(c.seed)
    u = rng.random((c.reps,TRAINS,c.n,7))
    noise = rng.normal(size=(c.reps,TRAINS,9))
    extra = np.empty((c.reps,TRAINS,2,c.n))
    for h,k in product(range(c.reps),range(TRAINS)):
        extra[h,k] = np.random.default_rng([c.seed,h,k,917]).random((2,c.n))
    return u,extra,noise

def available_spaces(c,noise):
    return np.maximum(0,np.rint(c.rooms()+noise*WIDTH*5)).astype(int)

def execute(c,draws):
    assert METRICS[30]=="new_near" and METRICS[54]=="flow_1_2" and len(METRICS)==126
    u,extra,noise = draws
    supply = available_spaces(c,noise)
    weights = c.weights()
    shares = np.array(c.shares)
    result = np.empty((c.reps,3,len(METRICS)))
    for h in range(c.reps):
        result[h] = simulate(u[h],extra[h],supply[h],shares,weights,c.entry,c.eligibility,c.late,
                             c.limit,c.attention,c.quality)
    assert np.isfinite(result).all()
    assert np.array_equal(result[:,:,1],result[:,:,36:39].sum(axis=2))
    assert np.all(result[:,:,30:33].sum(axis=2)==TRAINS*c.n)
    if c.attention==0:
        assert np.array_equal(result[:,0],result[:,1]) and np.array_equal(result[:,0],result[:,2])
    if c.quality==0:
        assert np.array_equal(result[:,1],result[:,2])
    return result

def validate_reference(c,result):
    if c.group!="reference":
        return
    if c.day:
        source = "learning"
    elif c.seed==722:
        source = "types"
    else:
        source = "peak_hour"
    with (OUT.parent/f"{source}.csv").open(encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    for i,policy in enumerate(POLICIES):
        if c.day and i!=1:
            continue
        def match(row):
            if row["policy"]!=policy or float(row["entry"])!=c.entry:
                return False
            if c.day:
                return int(row["day"])==c.day
            if source=="types":
                return row["mix"]==c.name[4:]
            return int(row["n"])==c.n and row["shape"]==("full" if c.capacity==140 else c.shape)
        row, = [r for r in rows if match(r)]
        expected = [float(row[k]) for k in COLS]
        np.testing.assert_allclose(result[:,i,:len(COLS)].mean(axis=0),expected,rtol=1e-11,atol=1e-11)

def comparison(x,y):
    diff = x-y
    gain = diff.mean()
    half = 1.96*diff.std(ddof=1)/np.sqrt(len(diff))
    low,high = gain-half,gain+half
    category = "positive" if low>THRESHOLD else ("negative" if high< -THRESHOLD else "neutral")
    return dict(gain=gain,relative_pct=100*gain/x.mean() if x.mean() else None,
                paired_sd=diff.std(ddof=1),low=low,high=high,category=category,
                worse_pct=100*(diff<0).mean(),better_pct=100*(diff>0).mean(),
                equal_pct=100*(diff==0).mean())

def save(name,rows):
    with (OUT/name).open("w",encoding="utf-8-sig",newline="") as f:
        w = csv.DictWriter(f,fieldnames=rows[0].keys())
        w.writeheader()
        w.writerows(rows)

def config(c):
    row = asdict(c)
    del row["shares"]
    return dict(**row,near=c.shares[0],exit=c.shares[1],quiet=c.shares[2],attention=c.attention,
                **{f"room{i+1}":x for i,x in enumerate(c.rooms())})

def main():
    OUT.mkdir(exist_ok=True,parents=True)
    cases = design()
    save("scenarios.csv",[config(c) for c in cases])
    (OUT/"metadata.json").write_text(json.dumps(dict(python=sys.version,system=platform.platform(),
        numpy=np.__version__,numba=numba.__version__,policies=POLICIES,metrics=METRICS,
        threshold=THRESHOLD,trains=6,headway=10,backup=.35,baseline_weights=COEF.tolist(),
        widths=WIDTH.tolist(),base=BASE.tolist(),seed=SEED_NEW,replications=REPS,
        scenarios=len(cases),raw_axes=["replication","policy","metric"]),indent=2))
    summary,paired,checks = [],[],[]
    last = None
    with gzip.open(OUT/"raw.csv.gz","wt",encoding="utf-8",newline="",compresslevel=2) as raw:
        writer = csv.writer(raw)
        writer.writerow(["name","hour","policy",*METRICS])
        for count,c in enumerate(sorted(cases,key=lambda s:(s.seed,s.reps,s.n)),1):
            key = c.seed,c.reps,c.n
            if key!=last:
                draws = inputs(c)
                last = key
            result = execute(c,draws)
            validate_reference(c,result)
            if c.name=="q33":
                assert np.array_equal(result,execute(c,inputs(c)))
            for i,policy in enumerate(POLICIES):
                data = result[:,i]
                writer.writerows([c.name,h+1,policy,*row] for h,row in enumerate(data))
                summary.append(dict(name=c.name,group=c.group,policy=policy,
                    **dict(zip(METRICS,data.mean(axis=0))),**dict(zip((k+"_sd" for k in METRICS),data.std(axis=0,ddof=1)))))
            for i,j in ((0,1),(0,2),(1,2)):
                x,y = result[:,i,0],result[:,j,0]
                paired.append(dict(name=c.name,group=c.group,base=POLICIES[i],policy=POLICIES[j],
                                   baseline=x.mean(),outcome=y.mean(),**comparison(x,y)))
                if c.name in ("q33","q70","d180_210_uneven","d240_140_uniform"):
                    for size in (100,250,500):
                        checks.append(dict(name=c.name,base=POLICIES[i],policy=POLICIES[j],reps=size,
                                           **comparison(x[:size],y[:size])))
            if count%10==0 or c.group=="reference":
                print(count,c.name,flush=True)
    save("summary.csv",summary)
    save("comparisons.csv",paired)
    save("convergence.csv",checks)
    print("Completed",len(cases),"scenarios")

if __name__=="__main__":
    main()

