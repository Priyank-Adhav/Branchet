"""An original 120 BPM score and Foley track for each edit, in stereo at 48 kHz."""
import wave
from pathlib import Path
import numpy as np

RATE = 48000
TAU = 2 * np.pi
# Bass, then close voicings for the electric piano
changes = [(38,57,61,64,66), (35,57,59,62,66), (31,55,59,62,69), (33,55,59,61,64),
           (42,57,61,64,69), (35,54,57,62,64), (40,55,59,62,66), (33,55,57,62,64)]
# Syncopated two-bar phrases, with answering notes during the wide shots.
phrases = [
    [(0,73),(.375,69),(.75,76),(1.375,74),(2.25,71),(3,66),(3.375,69)],
    [(.25,74),(.625,71),(1.5,69),(2,64),(2.75,71),(3.25,73)],
    [(0,69),(.625,76),(1,73),(1.75,69),(2.5,74),(3.25,78)],
    [(.25,71),(1,67),(1.375,66),(2.25,64),(2.875,69),(3.5,73)]
]
clicks = [8.54,11.67,13.29,15.92,18.5,24,25.25,28.45,29.55,34.38,37,41.54,
          54.32,60.72,65.53,68,71,77,79.54,80.66,81.74]
transitions = [3.68,6,9,12,15.15,20,22.5,25.87,27.97,30.12,34.92,42,45,
               48.07,53,54.93,60,65.97,71.35,73,76,79,82,83.58,85]

def clock(duration):
    return np.arange(round(duration * RATE)) / RATE

def place(at, samples, pan=0, bus=None):
    if bus is None:
        bus = music
    start = round(at * RATE)
    count = min(len(samples), len(bus)-start)
    if count <= 0 or start < 0:
        return
    weights = np.sqrt([1-pan,1+pan])
    bus[start:start+count] += samples[:count,None] * weights

def note(at, midi, gain, length, pan=0, kind='keys'):
    t = clock(length)
    phase = TAU * 440 * 2**((midi-69)/12) * t
    attack = .004
    if kind == 'bass':
        tone = np.sin(phase) + .21*np.sin(2*phase)+.1*np.sin(3*phase)
        amp = np.exp(-2.9*t)
    elif kind == 'bell':
        tone = np.sin(phase + .53*np.sin(phase*2)*np.exp(-11*t)) + .12*np.sin(3.003*phase)
        amp = np.exp(-4*t)
    else:
        attack = .013
        tone = .5*(np.sin(phase)+np.sin(phase*1.002))+.16*np.sin(phase*2.01)*np.exp(-4*t)
        amp = np.exp(-2.3*t)
    env = np.minimum(1,t/attack) * np.minimum(1,(length-t)/.055)
    place(at, gain*tone*amp*env,pan)

def noise(t, n=1):
    v = rng.normal(size=len(t))
    if n > 1:
        v = np.convolve(v,np.ones(n)/np.sqrt(n),'same')
    return v

def drums(at, bar, soft):
    for dt in ([0,1] if soft else [0,.875,1.5] if bar%2 else [0,.75,1.25]):
        t = clock(.32)
        phase = TAU*(49*t+2.4*(1-np.exp(-45*t)))
        place(at+dt, .31*np.sin(phase)*np.exp(-13*t)*np.minimum(1,t*700))
    for dt in (.5,1.5):
        t = clock(.135)
        rim = .072*noise(t,5)*np.exp(-40*t)+.089*np.sin(TAU*315*t)*np.exp(-54*t)
        place(at+dt,rim,.13)
    for i in range(8):
        if not i%2 and soft:
            continue
        t = clock(.112)
        hat = np.diff(noise(t),prepend=0)*np.exp(-63*t)
        place(at+.25*i+.009*(i%2),hat*(.019 if i%2 else .008),(-1)**i*.43)

def arrange(duration):
    bars = (duration-3)//2
    for i in range(bars):
        start = i*2
        sparse = start < 4 or (duration==90 and (44<=start<48 or 60<=start<64))
        root,*chord = changes[i%8]
        if duration==90 and 44<=start<60:
            root,*chord = changes[(i+2)%8]
        for n,key in enumerate(chord):
            pan = (n-1.5)*.25
            note(start+.013*n,key,.078,1.68,pan)
            if not sparse:
                note(start+1.25+.007*n,key,.044,.55,pan)
        note(start,root,.164,1.04,kind='bass')
        if not sparse:
            drums(start,i,start<10 or i%8==7)
            note(start+.77,root+12,.062,.27,kind='bass')
            note(start+1.24,root,.124,.62,kind='bass')
        if i%2==0 and start<duration-5:
            phrase=phrases[(i//2)%4]
            for j,(dt,key) in enumerate(phrase):
                if (sparse and j%2) or (20<=start<34 and j%3==1):
                    continue
                note(start+dt,key,.071,.88,.27*np.sin(j),'bell')
    end=duration-3
    for i,key in enumerate([38,57,62,66,69,76,78]):
        note(end+.053*i,key,.122 if i==0 else .072,2.45,(i-3)*.14)
    # Short stereo reflections on the score, leaving the click track dry.
    for delay,amount in [(.1875,.105),(.375,.115),(.75,.062)]:
        n=int(delay*RATE)
        music[n:]+=amount*music[:-n,::-1]

def tap(at,level,pan):
    for delay,hz,amp in [(0,1360,1),(.046,780,.64)]:
        t=clock(.065)
        f=hz*rng.uniform(.85,1.15)
        press=(.57*noise(t,4)+.8*np.sin(TAU*f*t)+.38*np.sin(TAU*f*.48*t))*np.exp(-105*t)
        place(at+delay,level*amp*press,pan,fx)

def effects(duration,regions):
    for start,stop,dest in regions:
        def cue(t):
            return dest+t-start
        for at in clicks:
            if start<=at<stop:
                tap(cue(at),.155,.15)
        for at in transitions:
            if start+.22<=at<stop:
                t=clock(.42)
                # Long paper sweep with a quieter, brighter leading edge.
                rush=.039*(noise(t,41)+.17*noise(t,4))*np.sin(np.pi*t/.42)**3
                place(cue(at)-.22,rush,-.33,fx)
                place(cue(at)-.195,rush*.67,.52,fx)
        for at in [.49,1.06,1.64,2.22]:
            if start<=at<stop:
                t=clock(.19)
                place(cue(at),.08*(noise(t,14)+np.sin(TAU*143*t))*np.exp(-25*t),.1,fx)
        for at in [13.5+i/7 for i in range(5)]+[62+i*2.42/23 for i in range(23) if i not in (5, 12, 18)]:
            if start<=at<stop:
                tap(cue(at)+rng.uniform(0,.043),rng.uniform(.021,.044),rng.uniform(-.38,.32))
        for at in [4.12,16.4,18.6,26.34,30.58,42.1,48.75,71.22,81.82,85.9]:
            if start<=at<stop:
                for i,hz in enumerate([880,1320]):
                    t=clock(.48)
                    place(cue(at)+i*.082,.062*np.sin(TAU*hz*t)*np.exp(-11*t)*np.minimum(1,500*t),.22,fx)

def save(name,data):
    pcm=np.rint(32767*np.clip(data,-.99,.99)).astype('<i2')
    with wave.open(str(Path("out")/name),"wb") as dest:
        dest.setparams((2,2,RATE,0,'NONE','not compressed'))
        dest.writeframes(pcm.tobytes())

for name,duration,regions in [
    ('tour',90,[(0,90,0)]),
    ('social',40,[(0,6,0),(20,33,6),(37,41,19),(55,59,23),(65,71,27),(80,83,33),(86,90,36)]),
    ('teaser',15,[(20,33,0),(86,88,13)])
]:
    music=np.zeros((duration*RATE,2),dtype=np.float32)
    fx=np.zeros_like(music)
    rng=np.random.default_rng(487)
    arrange(duration)
    effects(duration,regions)
    fade=int(.5*RATE)
    mix=.91*np.tanh(1.85*(music+fx))
    mix[-fade:]*=np.linspace(1,0,fade)[:,None]
    save(name+'.wav',mix)
