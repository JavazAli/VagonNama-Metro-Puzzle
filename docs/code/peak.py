"""Peak-hour experiment for a seven-car train. Run python peak.py (NumPy only)."""
from pathlib import Path
from itertools import product
import csv
import numpy as np

OUT = Path(__file__).resolve().parent / "peak_results"
OUT.mkdir(exist_ok=True)
HOURS = 160
TRAINS = 6
HEADWAY = 10
SEED = 611
# In train order, from front to rear. The two boundary cars have two sections each.
POSITION = np.array([1.,1.75,2.25,3.,4.,5.,5.75,6.25,7.])
WIDTH = np.array([1,.5,.5,1,1,1,.5,.5,1])
WOMEN = np.array([True,True,False,False,False,False,False,True,True])
DIST = abs(POSITION[:,None]-POSITION)
BASE = (30*WIDTH).astype(int)
# Population shares of three behavioral types, not fitted values.
MIXES = {"equal":[1/3]*3,"near":[.70,.15,.15],"exit":[.15,.70,.15],"space":[.15,.15,.70]}
# From the previous VagonNama model. One unit of walking is 20 seconds.
COEF = np.array([[1.65,.35,.55],[.55,1.8,.65],[.45,.45,2.1]])
POLICIES = ("off","queue","forecast","perfect")
SETTINGS = {"uniform":BASE,"uneven":np.array([27,12,8,36,45,38,12,12,20]),
            "full":(20*WIDTH).astype(int)}
assert SETTINGS["uneven"].sum()==210


def draws(n,seed):
    # Coupled counterfactuals use identical passengers, train arrivals and choices.
    rng = np.random.default_rng(seed)
    u = rng.random((HOURS,TRAINS,n,7))
    return u, rng.normal(size=(HOURS,TRAINS,9))


def cohort(u,mix,entry):
    n = len(u)
    typ = np.searchsorted(np.cumsum(MIXES[mix]),u[:,0])
    a,b,c = COEF[typ].T
    women = u[:,1]<.40
    allowed = women[:,None] | ~WOMEN
    # In the public section everyone may board. No forced assignment to a special section.
    origin = np.where(u[:,2]<entry,1.5,6.5)
    dest = np.select([u[:,3]<.40,u[:,3]<.65],[1.5,4.],default=6.5)
    start = abs(POSITION-origin[:,None])*16.67
    end = abs(POSITION-dest[:,None])*16.67
    v = np.log(WIDTH)-a[:,None]*start/20-b[:,None]*end/20
    v = np.where(allowed,v,-np.inf)
    # Visible queue prior, followed by a second logit draw with the same latent uniforms.
    def choice(x):
        prob = np.exp(x-x.max(axis=1,keepdims=True))
        cum = np.cumsum(prob,axis=1)/prob.sum(axis=1,keepdims=True)
        return (u[:,4,None]>cum[:,:-1]).sum(axis=1)
    first = choice(v)
    loads = np.bincount(first,minlength=9)/BASE
    place = choice(v-c[:,None]*loads)
    return dict(place=place,allowed=allowed,a=a,b=b,c=c,end=end,u=u,late=u[:,5]<.15)


def guide(group,old,room,policy,attention,walk_limit):
    # Old passengers keep their queue. Reserve space for them in the recommendation.
    p = group["place"].copy()
    if policy=="off":
        return p,0,0.
    demand = np.bincount(p,minlength=9)+np.bincount(old,minlength=9)
    forecast = BASE if policy=="queue" else room
    spare = forecast-demand
    # Show the closest alternative with usable space. Avoid advertising distant doors.
    for i in np.flatnonzero(spare<0):
        elig = np.flatnonzero((p==i)&~group["late"]&(group["u"][:,6]<attention))
        if not len(elig):
            continue
        choices = np.flatnonzero((spare>0)&(DIST[i]*16.67<=walk_limit))
        if not len(choices):
            continue
        # A posted message is the same for everyone in a given section.
        # Use the known assumed public/eligible mix, not the walkers' future decisions.
        reach = np.where(WOMEN[choices],.40,1.)
        j = choices[np.argmax(reach*spare[choices]/WIDTH[choices]-.15*DIST[i,choices])]
        # Passengers who cannot use a section never receive its recommendation.
        elig = elig[group["allowed"][elig,j]]
        if not len(elig):
            continue
        walk = DIST[i,j]*16.67
        dest_loss = group["end"][elig,j]-group["end"][elig,i]
        gap = demand[i]/max(forecast[i],1)-demand[j]/max(forecast[j],1)
        utility = group["c"][elig]*gap-group["a"][elig]*walk/20-group["b"][elig]*dest_loss/20
        # Decision noise independent of attention and initial choice.
        prob = 1/(1+np.exp(-np.clip(utility,-30,30)))
        moving = elig[group["decision"][elig]<prob]
        # One message per section per train, with a limit on new invitations.
        moving = moving[:max(0,min(int(spare[j]),int(-spare[i])))]
        p[moving] = j
        spare[i] += len(moving)
        spare[j] -= len(moving)
    walking = DIST[group["place"],p]*16.67
    return p,int((walking>0).sum()),walking.sum()


def run(supply,cohorts,policy,attention=.35,walk_limit=25,backup=.35):
    old=np.empty(0,dtype=int)
    old_allowed=np.empty((0,9),dtype=bool)
    total=0
    missed=unavoidable=unused=shifted=walk=0
    first_miss=0
    n=len(cohorts[0]["place"])
    for k,g in enumerate(cohorts):
        available = supply[k].copy()
        room = available if policy=="perfect" else np.rint(.6*available+.4*BASE).astype(int)
        # Forecast scenario: only imperfect prior information is assumed available.
        new,movers,seconds = guide(g,old,room,policy,attention,walk_limit)
        shifted+=movers
        walk+=seconds
        p=np.r_[old,new]
        allowed=np.concatenate((old_allowed,g["allowed"]))
        demand=np.bincount(p,minlength=9)
        # Earlier arrivals have priority. There are no extra seats invented by the sign.
        rank=np.empty(len(p),dtype=int)
        for i in range(9):
            idx=np.flatnonzero(p==i)
            rank[idx]=np.arange(len(idx))
        board=rank<available[p]
        spare=available-np.minimum(demand,available)
        # Some riders can switch to a nearby section before departure, even without a sign.
        retry=np.r_[np.ones(len(old),bool),g["retry"]<backup]
        for j in np.flatnonzero(~board & retry):
            if not spare.any():
                break
            candidates=np.flatnonzero((spare>0)&allowed[j]&(DIST[p[j]]<=1.01))
            if len(candidates):
                dest=candidates[np.argmin(DIST[p[j],candidates])]
                spare[dest]-=1
                board[j]=True
        # Lower bound for missed boardings with free access to all permitted sections.
        public_only=(~allowed[:,0]).sum()
        minimum=max(0,len(p)-available.sum(),public_only-available[~WOMEN].sum())
        left=(~board).sum()
        assert left>=minimum and spare.sum()==available.sum()-board.sum()
        assert left==len(p)-board.sum()
        first_miss+=int((~board[len(old):]).sum())
        missed+=left
        unavoidable+=minimum
        unused+=spare.sum()
        total+=len(p)
        old=p[~board]
        old_allowed=allowed[~board]
        # Waiting for the next train gives time to pick a less congested section.
        # Reallocate old passengers using only the currently visible queue.
        queued=np.bincount(old,minlength=9)
        for i in range(len(old)):
            queued[old[i]]-=1
            score=queued/BASE+.15*DIST[old[i]]
            old[i]=np.argmin(np.where(old_allowed[i],score,np.inf))
            queued[old[i]]+=1
    return np.array([missed,first_miss,unavoidable,missed-unavoidable,unused,len(old),
                     missed*HEADWAY,shifted,walk/(TRAINS*n),total],float)


COLS=("miss_events","first_misses","minimum","excess","unused","end_queue",
      "passenger_minutes","moves","walk_seconds","attempts")


def sample(n,shape,mix,entry,seed=SEED,attention=.35,backup=.35,limit=25,policies=POLICIES):
    u,noise=draws(n,seed)
    data={p:[] for p in policies}
    for h in range(HOURS):
        supply=np.maximum(0,np.rint(SETTINGS[shape]+noise[h]*WIDTH*5)).astype(int)
        cohorts=[]
        for k in range(TRAINS):
            g=cohort(u[h,k],mix,entry)
            # Additional independent draws for the movement choice and last-minute fallback.
            rng=np.random.default_rng([seed,h,k,917])
            g["decision"],g["retry"]=rng.random((2,n))
            cohorts.append(g)
        for policy in policies:
            data[policy].append(run(supply,cohorts,policy,attention,limit,backup))
    base=np.array(data["off"])
    rows=[]
    for name,r in data.items():
        r=np.array(r)
        benefit=base[:,0]-r[:,0]
        margin=1.96*benefit.std(ddof=1)/np.sqrt(HOURS)
        rows.append(dict(n=n,shape=shape,mix=mix,entry=entry,attention=attention,backup=backup,
                         limit=limit,policy=name,**dict(zip(COLS,r.mean(axis=0))),
                         fewer=benefit.mean(),low=benefit.mean()-margin,high=benefit.mean()+margin,
                         worse_pct=100*(benefit<0).mean(),improved_pct=100*(benefit>0).mean(),
                         relative_pct=100*benefit.mean()/max(1,base[:,0].mean())))
    return rows


def write(name,rows):
    with (OUT/name).open("w",encoding="utf-8-sig",newline="") as f:
        out=csv.DictWriter(f,fieldnames=rows[0].keys())
        out.writeheader()
        out.writerows(rows)


def learning():
    """Same simulated hour on each day, varying familiarity with the indicator."""
    rows = []
    for day in (1, 4, 6, 11, 30):
        decay = np.exp(-(day-1)/5)
        notice = .65-.50*decay
        misread = .20*decay
        # A misread sign is ignored. Only a correctly understood arrow can guide a choice.
        understood = notice*(1-misread)
        _, guided = sample(180,"uniform","equal",.8,attention=understood,
                           policies=("off","queue"))
        rows.append(dict(day=day,notice=notice,misread=misread,**guided))
    write("learning.csv",rows)
    return rows


def main():
    learning()
    rows=[]
    for n,shape in product((120,180,240),("uniform","uneven")):
        rows.extend(sample(n,shape,"equal",.8))
    rows.extend(sample(180,"full","equal",.8))
    write("peak_hour.csv",rows)
    tests=[]
    for mix,entry in product(MIXES,(.5,.8)):
        tests.extend(sample(180,"uniform",mix,entry,seed=722,policies=("off","queue","forecast")))
    write("types.csv",tests)
    alternatives=[]
    for a,b in product((.15,.35,.65),(.0,.35,.8)):
        alternatives.extend(sample(180,"uniform","equal",.8,seed=911,attention=a,backup=b,
                                   policies=("off","queue")))
    write("sensitivity.csv",alternatives)
    for r in rows:
        print(r["n"],r["shape"],r["policy"],*[round(r[k],2) for k in
              ("miss_events","first_misses","minimum","excess","fewer","relative_pct","walk_seconds","moves")])


if __name__=="__main__":
    main()
