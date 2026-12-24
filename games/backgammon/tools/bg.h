/* Backgammon for the development tools (training, rollouts). The same rules, features and network as src/engine.js,
   src/eval.js and src/bearoff.js; tests/run.js checks that the two agree (tests/fixtures/parity.json).

   A position is always seen by the player on roll: x[] is theirs, o[] the opponent's. Each side counts from its own
   side of the board: index 0 is its ace point, 23 its far point, 24 its bar. Point i of one side is 23-i of the other. */
#ifndef BG_H
#define BG_H
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>

typedef struct { int8_t x[25], o[25]; } Pos;
#define MAXPLAYS 4096
#define NI 218
#define NO 5
#define HMAX 128

/* ---------- random numbers: splitmix64, one stream per game ---------- */
typedef struct { uint64_t s; } Rng;
static inline uint64_t rnext(Rng *r){ uint64_t z=(r->s+=0x9E3779B97F4A7C15ull); z=(z^(z>>30))*0xBF58476D1CE4E5B9ull; z=(z^(z>>27))*0x94D049BB133111EBull; return z^(z>>31); }
static inline Rng rseed(uint64_t a, uint64_t b){ Rng r={a*0x9E3779B97F4A7C15ull^(b+0x632BE59BD9B4E019ull)}; rnext(&r); rnext(&r); return r; }
static inline int rdie(Rng *r){ return (int)((rnext(r)>>33)%6)+1; }
static inline double runi(Rng *r){ return (rnext(r)>>11)*(1.0/9007199254740992.0); }
static inline double rgauss(Rng *r){ double u=runi(r), v=runi(r); return sqrt(-2*log(u+1e-300))*cos(6.283185307179586*v); }

/* ---------- basics ---------- */
static inline int npieces(const int8_t *a){ int n=0; for(int i=0;i<25;i++) n+=a[i]; return n; }
static inline int pipsof(const int8_t *a){ int n=0; for(int i=0;i<25;i++) n+=a[i]*(i+1); return n; }
static inline int rear(const int8_t *a){ for(int i=24;i>=0;i--) if(a[i]) return i; return -1; }
static inline int contact(const Pos *p){ return rear(p->x)+rear(p->o)>23; }
static inline Pos swapped(const Pos *p){ Pos q; memcpy(q.x,p->o,25); memcpy(q.o,p->x,25); return q; }
static void startpos(Pos *p){ memset(p,0,sizeof *p); p->x[5]=5; p->x[7]=3; p->x[12]=5; p->x[23]=2; memcpy(p->o,p->x,25); }

/* ---------- legal plays: every distinct position the roll can reach ---------- */
typedef struct { Pos p[MAXPLAYS]; uint64_t h[MAXPLAYS]; int n, depth; } Plays;
static inline uint64_t phash(const Pos *p){ uint64_t h=1469598103934665603ull, w; const uint8_t *b=(const uint8_t*)p;
  for(int i=0;i<48;i+=8){ memcpy(&w,b+i,8); h=(h^w)*0x9E3779B97F4A7C15ull; h^=h>>29; } h=(h^(uint64_t)b[48]^((uint64_t)b[49]<<8))*0x9E3779B97F4A7C15ull; return h^(h>>31); }
static void addplay(Plays *L, const Pos *p, int depth){ if(depth<L->depth) return; if(depth>L->depth){ L->depth=depth; L->n=0; }
  uint64_t h=phash(p); for(int i=0;i<L->n;i++) if(L->h[i]==h) return;
  if(L->n<MAXPLAYS){ L->p[L->n]=*p; L->h[L->n++]=h; } }
/* one checker, one die: 1 if legal, with the new position in q */
static inline int step(const Pos *p, int from, int d, int rearx, Pos *q){ if(!p->x[from]||(p->x[24]&&from!=24)) return 0; int to=from-d;
  if(to>=0){ if(p->o[23-to]>1) return 0; *q=*p; q->x[from]--; q->x[to]++; if(q->o[23-to]==1){ q->o[23-to]=0; q->o[24]++; } return 1; }
  if(rearx>5||(to<-1&&from!=rearx)) return 0; *q=*p; q->x[from]--; return 1; }
static void rec2(Plays *L, const Pos *p, int d1, int d2){ int r=rear(p->x), any=0; Pos q, s;
  for(int f=r;f>=0;f--) if(step(p,f,d1,r,&q)){ any=0; int r2=rear(q.x); for(int g=r2;g>=0;g--) if(step(&q,g,d2,r2,&s)){ any=1; addplay(L,&s,2); } if(!any) addplay(L,&q,1); } }
static void rec4(Plays *L, const Pos *p, int d, int from, int depth){ int r=rear(p->x), any=0; Pos q;
  if(depth<4) for(int f=from<r?from:r;f>=0;f--) if(step(p,f,d,r,&q)){ any=1; rec4(L,&q,d,f,depth+1); }
  if(!any) addplay(L,p,depth); }
static void genplays(const Pos *p, int d1, int d2, Plays *L){ L->n=0; L->depth=0;
  if(d1==d2){ rec4(L,p,d1,24,0); return; }
  int hi=d1>d2?d1:d2, lo=d1>d2?d2:d1; rec2(L,p,hi,lo);
  if(L->depth!=1){ rec2(L,p,lo,hi); if(L->depth==1){ L->n=0; L->depth=0; rec2(L,p,hi,lo); if(L->depth==0) rec2(L,p,lo,hi); } }
  else { Plays *M=malloc(sizeof *M); M->n=0; M->depth=0; rec2(M,p,lo,hi); if(M->depth==2) memcpy(L,M,sizeof *M); free(M); } /* only the larger die, unless both can be used */
  if(L->depth==0){ L->n=0; addplay(L,p,0); } }

/* ---------- features (218): see src/eval.js ---------- */
static inline uint32_t revbits24(const int8_t *a, int atleast){ uint32_t m=0; for(int i=0;i<24;i++) if(a[i]>=atleast) m|=1u<<(23-i); return m; }
/* how many of the 36 rolls let `a` hit a lone checker of `b` */
static int hitrolls(const int8_t *a, const int8_t *b){ uint32_t S=0, B=0, T=0; for(int i=0;i<24;i++){ if(a[i]) S|=1u<<i; if(b[i]>=2) B|=1u<<(23-i); else if(b[i]==1) T|=1u<<(23-i); }
  if(!T) return 0; int bar=a[24], n=0;
  for(int d=1;d<=6;d++) for(int e=1;e<=d;e++){ int hit=0;
    if(bar){ uint32_t in1=(1u<<(24-d))&~B, in2=(1u<<(24-e))&~B; hit=((in1|in2)&T)!=0;
      if(!hit){ if(d==e){ if(in1&&bar<4){ int left=4-bar; uint32_t s=S|in1; for(int k=0;k<left&&!hit;k++){ s=(s>>d)&~B; hit=(s&T)!=0; } } }
        else if(bar==1) hit=(in1&&(((S|in1)>>e)&T))||(in2&&(((S|in2)>>d)&T)); } }
    else if(d==e){ uint32_t s=S; for(int k=0;k<4&&!hit;k++){ s=(s>>d)&~B; hit=(s&T)!=0; } }
    else hit=((S>>d)&T)||((S>>e)&T)||(((((S>>d)|(S>>e))&~B)&~0u)&&((((S>>d)&~B)>>e|((S>>e)&~B)>>d)&T));
    if(hit) n+=d==e?1:2; }
  return n; }
static void sidefeat(const int8_t *a, const int8_t *b, float *f){ int off=15-npieces(a);
  for(int i=0;i<25;i++){ int n=a[i]; f[i*4]=n==1; f[i*4+1]=n>=2; f[i*4+2]=n>=3; f[i*4+3]=n>3?(n-3)*.5f:0; }
  f[100]=(off<5?off:5)/5.f; f[101]=off>5?((off<10?off:10)-5)/5.f:0; f[102]=off>10?(off-10)/5.f:0;
  f[103]=pipsof(a)/167.f; int home=0, run=0, best=0, back=0; for(int i=0;i<6;i++) home+=a[i]>=2; for(int i=0;i<24;i++){ if(a[i]>=2){ if(++run>best) best=run; } else run=0; } for(int i=18;i<25;i++) back+=a[i];
  f[104]=home/6.f; f[105]=hitrolls(a,b)/36.f; f[106]=best/6.f;
  int r=rear(b), blk=0; for(int k=1;k<=6;k++){ int t=r-k; if(t>=0&&a[23-t]>=2) blk++; } f[107]=blk/6.f; f[108]=back/4.f; }
static void features(const Pos *p, float *f){ sidefeat(p->x,p->o,f); sidefeat(p->o,p->x,f+109); }

/* ---------- networks: 218 inputs, one ReLU layer, 5 sigmoid outputs ----------
   outputs: win, win a gammon or more, win a backgammon, lose a gammon or more, lose a backgammon */
typedef struct { int H; float w[NI+1][HMAX]; float v[HMAX+1][NO]; } Net;
typedef struct { Net c, r; } Nets; /* contact, race */
static void netfwd(const Net *n, const float *f, float *h, float *y){ int H=n->H; memcpy(h,n->w[NI],sizeof(float)*H);
  for(int i=0;i<NI;i++) if(f[i]!=0){ const float c=f[i], *w=n->w[i]; for(int j=0;j<H;j++) h[j]+=c*w[j]; }
  float s[NO]; for(int k=0;k<NO;k++) s[k]=n->v[H][k];
  for(int j=0;j<H;j++){ if(h[j]<=0){ h[j]=0; continue; } for(int k=0;k<NO;k++) s[k]+=h[j]*n->v[j][k]; }
  for(int k=0;k<NO;k++){ float u=s[k]; if(u<-25) u=-25; if(u>25) u=25; y[k]=1.f/(1.f+expf(-u)); } }

/* ---------- the bear-off table: rolls to finish, for every way to have up to 15 checkers at home ---------- */
#define NBO 54264
#define BOL 32
static float (*BO)[BOL]; static int CB[22][7];
static int boindex(const int8_t *a){ int n=0, k=0; for(int i=0;i<6;i++){ n+=a[i]; k+=CB[n+i][i+1]; } return k; }
static void bearoff_build(void){ for(int n=0;n<22;n++) for(int k=0;k<7;k++) CB[n][k]=k==0?1:n==0?0:CB[n-1][k-1]+CB[n-1][k];
  BO=calloc(NBO,sizeof *BO); float *mean=calloc(NBO,sizeof(float)); BO[0][0]=1; static Plays L;
  /* fewest pips first, so every position a play can reach is already done */
  int (*all)[6]=malloc(NBO*sizeof *all), *ord=malloc(NBO*sizeof(int)), cnt[92]={0}, n=0, c[6];
  for(c[0]=0;c[0]<=15;c[0]++) for(c[1]=0;c[0]+c[1]<=15;c[1]++) for(c[2]=0;c[0]+c[1]+c[2]<=15;c[2]++) for(c[3]=0;c[0]+c[1]+c[2]+c[3]<=15;c[3]++) for(c[4]=0;c[0]+c[1]+c[2]+c[3]+c[4]<=15;c[4]++) for(c[5]=0;c[0]+c[1]+c[2]+c[3]+c[4]+c[5]<=15;c[5]++){ memcpy(all[n++],c,sizeof c); }
  int at[92]; for(int i=0;i<n;i++){ int s=0; for(int j=0;j<6;j++) s+=all[i][j]*(j+1); cnt[s]++; } at[0]=0; for(int s=1;s<92;s++) at[s]=at[s-1]+cnt[s-1];
  for(int i=0;i<n;i++){ int s=0; for(int j=0;j<6;j++) s+=all[i][j]*(j+1); ord[at[s]++]=i; }
  for(int q=1;q<n;q++){ Pos p; memset(&p,0,sizeof p); for(int j=0;j<6;j++) p.x[j]=all[ord[q]][j]; int id=boindex(p.x); float *D=BO[id];
    for(int d=1;d<=6;d++) for(int e=1;e<=d;e++){ genplays(&p,d,e,&L); int bi=0; float bm=1e9; for(int i=0;i<L.n;i++){ int k=boindex(L.p[i].x); if(mean[k]<bm){ bm=mean[k]; bi=k; } }
      float w=(d==e?1:2)/36.f; for(int i=0;i<BOL-1;i++) D[i+1]+=w*BO[bi][i]; }
    float m=0; for(int i=0;i<BOL;i++) m+=i*D[i]; mean[id]=m; }
  free(all); free(ord); free(mean); }
/* chance that the player on roll finishes first */
static float bowin(const int8_t *a, const int8_t *b){ const float *A=BO[boindex(a)], *B=BO[boindex(b)]; float s=0, tail=1; for(int i=0;i<BOL;i++){ s+=A[i]*tail; tail-=B[i]; } return s>1?1:s; }

/* ---------- evaluation ---------- */
static inline void finished(const Pos *p, float *y){ /* the opponent (who just moved) has borne everything off */
  y[0]=y[1]=y[2]=y[3]=y[4]=0; if(npieces(p->x)==15){ y[3]=1; int b=p->x[24]; for(int i=18;i<24;i++) b+=p->x[i]; if(b) y[4]=1; } }
static void clampout(const Pos *p, float *y){ if(npieces(p->o)<15) y[1]=y[2]=0; if(npieces(p->x)<15) y[3]=y[4]=0;
  if(y[1]>y[0]) y[1]=y[0]; if(y[2]>y[1]) y[2]=y[1]; if(y[3]>1-y[0]) y[3]=1-y[0]; if(y[4]>y[3]) y[4]=y[3]; }
static void evalpos(const Nets *N, const Pos *p, float *y){ if(!npieces(p->o)){ finished(p,y); return; }
  float f[NI], h[HMAX]; features(p,f); int rx=rear(p->x), ro=rear(p->o);
  if(rx+ro>23){ netfwd(&N->c,f,h,y); clampout(p,y); return; }
  netfwd(&N->r,f,h,y); if(rx<6&&ro<6) y[0]=bowin(p->x,p->o); clampout(p,y); }
static inline void flip(const float *y, float *z){ z[0]=1-y[0]; z[1]=y[3]; z[2]=y[4]; z[3]=y[1]; z[4]=y[2]; }
static inline float equity(const float *y){ return 2*y[0]-1+y[1]+y[2]-y[3]-y[4]; }
/* best play by the network alone; the result is seen by the player who moved */
static int bestplay(const Nets *N, Plays *L, float *out, float noise, Rng *r){ int bi=0; float be=-1e9, y[NO], z[NO];
  for(int i=0;i<L->n;i++){ Pos q=swapped(&L->p[i]); evalpos(N,&q,y); flip(y,z); float e=equity(z)+(noise>0?noise*(float)rgauss(r):0); if(e>be){ be=e; bi=i; if(out) memcpy(out,z,sizeof z); } }
  return bi; }
/* chances for the player on roll, averaged over the 21 rolls with the best play for each */
static void lookahead(const Nets *N, const Pos *p, float *y, Plays *L){ if(!npieces(p->o)){ finished(p,y); return; } float z[NO]; memset(y,0,sizeof(float)*NO);
  for(int d=1;d<=6;d++) for(int e=1;e<=d;e++){ genplays(p,d,e,L); bestplay(N,L,z,0,0); float w=(d==e?1:2)/36.f; for(int k=0;k<NO;k++) y[k]+=w*z[k]; } }
static int loadnets(Nets *N, const char *f){ FILE *h=fopen(f,"rb"); if(!h) return 0; size_t n=fread(N,sizeof *N,1,h); fclose(h); return n==1; }
static void savenets(const Nets *N, const char *f){ FILE *h=fopen(f,"wb"); fwrite(N,sizeof *N,1,h); fclose(h); }
#endif
