# Original lo-fi night-drive loop for Sentiment. Every sound is synthesized here.
import numpy as np, scipy.signal as ss, sys
SR=44100; BPM=72; beat=60/BPM; bar=4*beat; BARS=32; N=int(round(BARS*bar*SR)); rng=np.random.default_rng(7)
t=np.arange(N)/SR
def midi(n): return 440*2**((n-69)/12)
L=np.zeros(N); R=np.zeros(N)
def add(sig,start,pan=0.0,gain=1.0):
    i=int(start*SR)%N; n=len(sig); idx=(np.arange(n)+i)%N
    np.add.at(L,idx,sig*gain*np.sqrt((1-pan)/2)); np.add.at(R,idx,sig*gain*np.sqrt((1+pan)/2))
def env(n,a,d,s,r_,hold):
    A=int(a*SR);D=int(d*SR);H=max(int(hold*SR)-A-D,0);Rr=int(r_*SR)
    e=np.concatenate([np.linspace(0,1,A,False),np.linspace(1,s,D,False),np.full(H,s),np.linspace(s,0,Rr)])
    return e[:n] if len(e)>=n else np.pad(e,(0,n-len(e)))
# chords: Fmaj9, Em7, Dm9, Cmaj7/G-ish (nostalgic descending)
prog=[[53,57,60,64,67],[52,55,59,62,67],[50,53,57,60,64],[48,52,55,59,62]]
bass=[41,40,38,43]
for b in range(BARS):
    ch=prog[b%4]; st=b*bar
    # pad: detuned saws, lowpassed
    n=int((bar+1.5)*SR); tt=np.arange(n)/SR; pad=np.zeros(n)
    for k in ch:
        for det in (-0.08,0.08):
            f=midi(k+det/1); pad+=ss.sawtooth(2*np.pi*f*tt+rng.uniform(0,6))
    sos=ss.butter(2,900,fs=SR,output='sos'); pad=ss.sosfilt(sos,pad)*env(n,0.6,0.5,0.8,1.5,bar)
    add(pad/len(ch)/2,st,0,0.22)
    # bass: sine + soft 2nd harmonic
    for hit,ln in ((0,1.6),(2.5,1.2)):
        n=int(ln*SR); tt=np.arange(n)/SR; f=midi(bass[b%4]-12+12)
        bs=np.sin(2*np.pi*f*tt)+0.25*np.sin(4*np.pi*f*tt); add(bs*env(n,0.01,0.3,0.6,0.4,ln-0.4),st+hit*beat,0,0.28)
    # keys: FM e-piano arpeggio
    pat=[0,2,4,3,1,2,4,2] if b%2==0 else [4,3,1,2,0,2,3,4]
    for j,ix in enumerate(pat):
        if b%4==3 and j>5: continue
        n=int(1.4*SR); tt=np.arange(n)/SR; f=midi(ch[ix]+12)
        mod=np.sin(2*np.pi*f*tt)*1.2*np.exp(-tt*6)
        ep=np.sin(2*np.pi*f*tt+mod)*np.exp(-tt*2.6)
        sw=0.06 if j%2 else 0
        add(ep,st+j*beat/2+sw,(-0.4 if j%2 else 0.35),0.11*(0.8+0.4*rng.random()))
    # drums from bar 4 on, half bars sparse
    if b>=2:
        for q in range(4):
            bt=st+q*beat
            if q in (0,):
                n=int(0.4*SR); tt=np.arange(n)/SR; f=55+70*np.exp(-tt*30)
                add(np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-tt*9),bt,0,0.5)
            if q==2 and True:
                n=int(0.4*SR); tt=np.arange(n)/SR; f=55+70*np.exp(-tt*30)
                if b%2: add(np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-tt*9),bt+beat/2+0.04,0,0.38)
            if q in (1,3):
                n=int(0.35*SR); tt=np.arange(n)/SR
                sn=ss.sosfilt(ss.butter(2,[700,5000],'bandpass',fs=SR,output='sos'),rng.standard_normal(n))*np.exp(-tt*14)
                sn+=np.sin(2*np.pi*190*tt)*np.exp(-tt*25)*0.5
                add(sn,bt+0.02,0.1,0.16)
            for h in range(2):
                n=int(0.08*SR); tt=np.arange(n)/SR
                hh=ss.sosfilt(ss.butter(2,7000,'highpass',fs=SR,output='sos'),rng.standard_normal(n))*np.exp(-tt*60)
                add(hh,bt+h*beat/2+(0.07 if h else 0),0.3,0.05*(1.3 if h==0 else 0.8))
mix=np.stack([L,R])
# reverb: FFT-convolve with decaying noise, circular so the loop wraps
ir_n=int(2.2*SR); ir=rng.standard_normal((2,ir_n))*np.exp(-np.arange(ir_n)/SR*3.2); ir=ss.sosfilt(ss.butter(1,3500,fs=SR,output='sos'),ir)
ir=np.pad(ir,((0,0),(0,N-ir_n)))
wet=np.real(np.fft.ifft(np.fft.fft(mix)*np.fft.fft(ir))); mix=mix+wet/np.abs(wet).max()*np.abs(mix).max()*0.35
# tape wow/flutter: time-varying read position (circular)
wow=0.0018*np.sin(2*np.pi*0.5*t)+0.0004*np.sin(2*np.pi*6.3*t)
pos=(np.arange(N)+wow*SR)%N
for c in range(2): mix[c]=np.interp(pos,np.arange(N),mix[c],period=N)
# old-tape tone: roll off highs and lows, a touch of saturation
mix=ss.sosfiltfilt(ss.butter(2,[45,7500],'bandpass',fs=SR,output='sos'),np.tile(mix,3),axis=1)[:,N:2*N]
mix=np.tanh(mix/np.abs(mix).max()*1.6)
# vinyl crackle + hiss
cr=np.zeros(N); pops=rng.integers(0,N,int(BARS*bar*9)); cr[pops]=rng.standard_normal(len(pops))*rng.random(len(pops))**3
cr=ss.sosfiltfilt(ss.butter(2,2500,'highpass',fs=SR,output='sos'),np.tile(cr,3))[N:2*N]
hiss=ss.sosfiltfilt(ss.butter(2,[2000,9000],'bandpass',fs=SR,output='sos'),np.tile(rng.standard_normal(N),3))[N:2*N]*0.012
mix+=cr*0.25+hiss
mix=mix/np.abs(mix).max()*0.5
import wave
w=wave.open(sys.argv[1],'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((mix.T*32767).astype('<i2').tobytes()); w.close()
print(N/SR,'s')
