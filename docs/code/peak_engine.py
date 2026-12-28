"""Accelerated peak model. Keep peak.py as the executable reference."""
import numpy as np
from numba import njit
from peak import BASE, WIDTH, WOMEN, POSITION, DIST, COEF, TRAINS, HEADWAY, COLS

METRICS = (*COLS, "wait_min_per_new", "walk_total_sec", "followers_pct",
           "blocked", "eligible_offers", "overfull_targets", "target_excess",
           "peak_queue", "public_unused", "special_unused", "restricted_lower_bound",
           "general_misses", "special_misses", "general_moves", "special_moves",
           "restricted_misses", "eligible_misses", "restricted_new", "eligible_new", "access_blocked",
           *[f"{m}_{t}" for m in ("new","miss","unique","move","walk") for t in ("near","exit","quiet")],
           *[f"peak_{i}" for i in range(1,10)],
           *[f"flow_{i}_{j}" for i in range(1,10) for j in range(1,10) if i!=j])

@njit(cache=True)
def pick(v, u):
    weights = np.exp(v - v.max())
    cumulative = np.cumsum(weights)
    for j in range(8):
        if u <= cumulative[j]/weights.sum():
            return j
    return 8

@njit(cache=True)
def population(u, shares, weights, entry, eligibility):
    n = len(u)
    types = np.empty(n, np.int64)
    access = u[:,1] < eligibility
    place = np.empty(n, np.int64)
    end = np.empty((n,9))
    v = np.empty_like(end)
    loads = np.zeros(9)
    for i in range(n):
        t = int(u[i,0]>=shares[0]) + int(u[i,0]>=shares[0]+shares[1])
        types[i] = t
        origin = 1.5 if u[i,2]<entry else 6.5
        dest = 1.5 if u[i,3]<.4 else (4. if u[i,3]<.65 else 6.5)
        for j in range(9):
            end[i,j] = abs(POSITION[j]-dest)*16.67
            start = abs(POSITION[j]-origin)*16.67
            v[i,j] = np.log(WIDTH[j])-weights[t,0]*start/20-weights[t,1]*end[i,j]/20
            if WOMEN[j] and not access[i]:
                v[i,j] = -np.inf
        loads[pick(v[i],u[i,4])] += 1
    for i in range(n):
        place[i] = pick(v[i]-weights[types[i],2]*(loads/BASE),u[i,4])
    return place, types, access, end

@njit(cache=True)
def guide(r, p, old, demand, forecast, supply, types, access, end, weights,
          u, decision, attention, late, limit, eligibility):
    spare = forecast-demand
    targets = np.zeros(9, np.int64)
    for i in range(9):
        if spare[i]>=0:
            continue
        best, j = -np.inf, -1
        for k in range(9):
            if spare[k]>0 and DIST[i,k]*16.67<=limit:
                reach = eligibility if WOMEN[k] else 1.
                score = reach*spare[k]/WIDTH[k]-.15*DIST[i,k]
                if score>best:
                    best, j = score, k
        quota = min(-spare[i],spare[j]) if j>=0 else 0
        for x in range(len(u)):
            if p[old+x]!=i or u[x,5]<late or u[x,6]>=attention:
                continue
            if j<0 or (WOMEN[j] and not access[x]):
                # Count only a genuine lack of a reachable, permitted alternative.
                feasible = False
                for k in range(9):
                    if spare[k]>0 and DIST[i,k]*16.67<=limit and (access[x] or not WOMEN[k]):
                        feasible = True
                if not feasible:
                    r[13] += 1
                    if j>=0 and not access[x]:
                        r[29] += 1
                continue
            r[14] += 1
            if quota==0:
                continue
            t = types[x]
            walk = DIST[i,j]*16.67
            gap = demand[i]/max(forecast[i],1)-demand[j]/max(forecast[j],1)
            delta = weights[t,2]*gap-weights[t,0]*walk/20-weights[t,1]*(end[x,j]-end[x,i])/20
            if decision[x]<1/(1+np.exp(-max(-30.,min(30.,delta)))):
                p[old+x] = j
                quota -= 1
                spare[i] += 1
                spare[j] -= 1
                targets[j] += 1
                r[7] += 1
                r[11] += walk
                r[23+int(WOMEN[j])] += 1
                r[39+t] += 1
                r[42+t] += walk
                r[54+8*i+j-int(j>i)] += 1
    for j in range(9):
        if targets[j]:
            excess = max(0, demand[j]+targets[j]-supply[j])-max(0,demand[j]-supply[j])
            r[15] += int(excess>0)
            r[16] += excess

@njit(cache=True)
def simulate(u, extra, supply, shares, weights, entry, eligibility, late, limit, attention, quality):
    n = u.shape[1]
    result = np.zeros((3,len(METRICS)))
    # Draw passenger attributes once, then reuse them in all three counterfactuals.
    groups = [population(u[k],shares,weights,entry,eligibility) for k in range(TRAINS)]
    for policy in range(3):
        r = result[policy]
        p = np.empty(n*TRAINS,np.int64)
        access = np.empty(n*TRAINS,np.bool_)
        types = np.empty(n*TRAINS,np.int64)
        old = 0
        for k in range(TRAINS):
            place, typ, permit, end = groups[k]
            count = old+n
            p[old:count], access[old:count], types[old:count] = place,permit,typ
            available = supply[k]
            ready = np.zeros(9,np.int64)
            for x in range(count):
                ready[p[x]] += 1
            if policy:
                forecast = BASE if policy==1 else np.rint(quality*available+(1-quality)*BASE).astype(np.int64)
                guide(r,p,old,ready,forecast,available,typ,permit,end,weights,
                      u[k],extra[k,0],attention,late,limit,eligibility)
            spare = available.copy()
            queue = np.zeros(9,np.int64)
            boarded = np.zeros(count,np.bool_)
            restricted = 0
            for x in range(count):
                j = p[x]
                assert access[x] or not WOMEN[j]
                restricted += int(not access[x])
                queue[j] += 1
                if spare[j]>0:
                    spare[j] -= 1
                    boarded[x] = True
                if x>=old:
                    r[27+int(access[x])] += 1
                    r[30+types[x]] += 1
            for j in range(9):
                r[45+j] = max(r[45+j],queue[j])
            r[17] = max(r[17],queue.max())
            for x in range(count):
                if boarded[x] or (x>=old and extra[k,1,x-old]>=.35):
                    continue
                nearest, dest = 1.01, -1
                for j in range(9):
                    distance = DIST[p[x],j]
                    if distance<=1.01 and spare[j]>0 and (access[x] or not WOMEN[j]):
                        if dest<0 or distance<nearest:
                            nearest, dest = distance, j
                if dest>=0:
                    spare[dest] -= 1
                    boarded[x] = True
            general = 0
            for j in range(9):
                assert 0<=spare[j]<=available[j]
                r[18+int(WOMEN[j])] += spare[j]
                if not WOMEN[j]:
                    general += available[j]
            lower = max(0,count-available.sum())
            minimum = max(lower,restricted-general)
            r[20] += minimum-lower
            r[2] += minimum
            r[9] += count
            left = 0
            queue[:] = 0
            for x in range(count):
                if not boarded[x]:
                    j, t = p[x],types[x]
                    r[21+int(WOMEN[j])] += 1
                    r[25+int(access[x])] += 1
                    r[33+t] += 1
                    if x>=old:
                        r[1] += 1
                        r[36+t] += 1
                    p[left],access[left],types[left] = j,access[x],t
                    queue[j] += 1
                    left += 1
            assert left>=minimum and count-left==available.sum()-spare.sum()
            r[0] += left
            r[4] += spare.sum()
            old = left
            for x in range(old):
                start = p[x]
                queue[start] -= 1
                best = np.inf
                for j in range(9):
                    if access[x] or not WOMEN[j]:
                        score = queue[j]/BASE[j]+.15*DIST[start,j]
                        if score<best:
                            best, p[x] = score, j
                queue[p[x]] += 1
        r[3] = r[0]-r[2]
        r[5] = old
        r[6] = r[0]*HEADWAY
        r[8] = r[11]/(TRAINS*n)
        r[10] = r[6]/(TRAINS*n)
        r[12] = 100*r[7]/(TRAINS*n)
        assert r[1]<=r[0] and r[7]==r[54:].sum() and r[0]==r[21]+r[22]
    return result

