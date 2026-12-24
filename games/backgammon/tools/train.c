/* Trains the networks by self-play. Our own code; the method is temporal-difference learning (Tesauro, TD-Gammon).

   gcc -O3 -march=native -ffast-math -pthread -o train train.c -lm
   ./train nets.bin [seed] [td rounds] [lookahead rounds]     repeatable: the same seed gives the same numbers
   ./train match a.bin b.bin games                            points per game of a against b, no lookahead

   Stage 1: play games with the current networks, then fit every position to its lambda-return.
   Stage 2: fit positions from new games to the one-roll lookahead of the current networks. */
#include "bg.h"
#include <pthread.h>
#include <time.h>
#include <stddef.h>
#define NT 4
#define HC 96
#define HR 32
typedef struct { Pos p; float t[NO]; } Sample;
static Nets N; static uint64_t SEED=1;

/* ---------- self-play ---------- */
#define GAMES 4000
#define CAP 1600000
static Sample *S; static int *gstart; static Sample *TB[NT]; static int TN[NT];
static float LAMBDA; static int STAGE, ROUND;
static void *playgames(void *arg){ long t=(long)arg; Plays *L=malloc(sizeof *L); int n=0; Sample *B=TB[t];
  for(int g=(int)t;g<GAMES;g+=NT){ Rng r=rseed(SEED*1000003+ROUND,g); Pos p; startpos(&p); int first=n; float noise=g%4==3?.12f:g%4==2?.04f:0; int d,e; do{ d=rdie(&r); e=rdie(&r); }while(d==e);
    int ply=0; for(;;){ if(n<CAP/NT){ B[n].p=p; n++; } genplays(&p,d,e,L); int i=bestplay(&N,L,0,noise,&r); p=swapped(&L->p[i]); if(!npieces(p.o)||++ply>600) break; d=rdie(&r); e=rdie(&r); }
    if(STAGE==1){ float ret[NO], v[NO]; finished(&p,ret); /* seen by the player on roll at the end */
      for(int k=n-1;k>=first;k--){ float z[NO]; flip(ret,z); evalpos(&N,&B[k].p,v); memcpy(B[k].t,z,sizeof z); for(int q=0;q<NO;q++) ret[q]=LAMBDA*z[q]+(1-LAMBDA)*v[q]; } }
    else { int m=first; for(int k=first;k<n;k++) if(k-first<2||rnext(&r)%3==0){ B[m].p=B[k].p; lookahead(&N,&B[m].p,B[m].t,L); m++; } n=m; } }
  TN[t]=n; free(L); return 0; }

/* ---------- fitting: Adam on cross-entropy; each batch is split into fixed shares, so sums don't depend on timing ---------- */
typedef struct { float w[NI+1][HMAX], v[HMAX+1][NO]; } Grad;
typedef struct { Grad m, s; double t; } Adam;
static Adam AC, AR; static Grad G[NT][2]; static Sample *BATCH; static int *PERM; static int BN, CNT[NT][2];
static double LOSS[NT];
static void *gradpart(void *arg){ long t=(long)arg; memset(G[t],0,sizeof G[t]); CNT[t][0]=CNT[t][1]=0; LOSS[t]=0; float f[NI], h[HMAX], y[NO];
  for(int i=(int)t;i<BN;i+=NT){ const Sample *s=&BATCH[PERM[i]]; int k=!contact(&s->p); const Net *n=k?&N.r:&N.c; Grad *g=&G[t][k]; CNT[t][k]++; features(&s->p,f); netfwd(n,f,h,y); int H=n->H; float d[HMAX]={0};
    static const float W[NO]={1,1,.5f,1,.5f};
    for(int o=0;o<NO;o++){ float e=(y[o]-s->t[o])*W[o]; LOSS[t]+=(y[o]-s->t[o])*(y[o]-s->t[o]); g->v[H][o]+=e; for(int j=0;j<H;j++) if(h[j]>0){ g->v[j][o]+=e*h[j]; d[j]+=e*n->v[j][o]; } }
    for(int j=0;j<H;j++) g->w[NI][j]+=d[j]; for(int q=0;q<NI;q++) if(f[q]!=0){ const float c=f[q]; float *w=g->w[q]; for(int j=0;j<H;j++) w[j]+=c*d[j]; } }
  return 0; }
static void run(void *(*fn)(void*)){ pthread_t th[NT]; for(long t=0;t<NT;t++) pthread_create(&th[t],0,fn,(void*)t); for(int t=0;t<NT;t++) pthread_join(th[t],0); }
static void adam(Adam *A, float *par, int n, int k, size_t off, float lr, int cnt){ float *m=(float*)((char*)&A->m+off), *s=(float*)((char*)&A->s+off); float b1=1-powf(.9f,A->t), b2=1-powf(.999f,A->t);
  for(int i=0;i<n;i++){ float g=0; for(int t=0;t<NT;t++) g+=((float*)((char*)&G[t][k]+off))[i]; g/=cnt; m[i]=.9f*m[i]+.1f*g; s[i]=.999f*s[i]+.001f*g*g; par[i]-=lr*(m[i]/b1)/(sqrtf(s[i]/b2)+1e-7f); } }
static double fit(int n, int bs, float lr){ double loss=0; Rng r=rseed(SEED+77,ROUND); for(int i=0;i<n;i++) PERM[i]=i; for(int i=n-1;i>0;i--){ int j=(int)(rnext(&r)%(i+1)), x=PERM[i]; PERM[i]=PERM[j]; PERM[j]=x; }
  int *perm0=PERM; BATCH=S; for(int a=0;a+bs<=n;a+=bs){ PERM=perm0+a; BN=bs; run(gradpart); for(int t=0;t<NT;t++) loss+=LOSS[t];
    for(int k=0;k<2;k++){ int c=0; for(int t=0;t<NT;t++) c+=CNT[t][k]; if(c<4) continue; Net *q=k?&N.r:&N.c; Adam *A=k?&AR:&AC; A->t++; adam(A,&q->w[0][0],(NI+1)*HMAX,k,offsetof(Grad,w),lr,c); adam(A,&q->v[0][0],(HMAX+1)*NO,k,offsetof(Grad,v),lr,c); } }
  PERM=perm0; return loss/n; }
static void initnet(Net *n, int H, Rng *r){ memset(n,0,sizeof *n); n->H=H; for(int i=0;i<=NI;i++) for(int j=0;j<H;j++) n->w[i][j]=(float)rgauss(r)*.12f; for(int j=0;j<H;j++) for(int k=0;k<NO;k++) n->v[j][k]=(float)rgauss(r)*.05f; }

/* ---------- a against b, each pair of games with the same dice and sides swapped ---------- */
static Nets MA, MB; static int MG; static double MS[NT], MQ[NT]; static int MW[NT];
static void *matchpart(void *arg){ long t=(long)arg; Plays *L=malloc(sizeof *L); MS[t]=MQ[t]=0; MW[t]=0;
  for(int g=(int)t;g<MG;g+=NT) for(int sw=0;sw<2;sw++){ Rng r=rseed(99,g); Pos p; startpos(&p); int d,e; do{ d=rdie(&r); e=rdie(&r); }while(d==e); int a=sw;
    for(;;){ genplays(&p,d,e,L); int i=bestplay(a?&MB:&MA,L,0,0,0); p=swapped(&L->p[i]); a^=1; if(!npieces(p.o)) break; d=rdie(&r); e=rdie(&r); }
    float y[NO]; finished(&p,y); double pts=-equity(y); if(a==0) pts=-pts; MS[t]+=pts; MQ[t]+=pts*pts; MW[t]+=pts>0; }
  free(L); return 0; }
static void match(const char *la, const char *lb){ run(matchpart); double s=0,q=0; int w=0; for(int t=0;t<NT;t++){ s+=MS[t]; q+=MQ[t]; w+=MW[t]; } double n=MG*2.0; printf("%s v %s: %+.4f points a game (+-%.4f), wins %.1f%%\n",la,lb,s/n,sqrt(q/n)/sqrt(n),100*w/n); fflush(stdout); }

int main(int c, char **v){ bearoff_build();
  if(c>4&&!strcmp(v[1],"match")){ if(!loadnets(&MA,v[2])||!loadnets(&MB,v[3])) return 1; MG=atoi(v[4])/2; match(v[2],v[3]); return 0; }
  if(c<2) return 1;
  if(c>2) SEED=strtoull(v[2],0,10); int td=c>3?atoi(v[3]):240, la=c>4?atoi(v[4]):60;
  S=malloc(sizeof(Sample)*CAP); PERM=malloc(sizeof(int)*CAP); for(int t=0;t<NT;t++) TB[t]=malloc(sizeof(Sample)*(CAP/NT));
  Rng r=rseed(SEED,12345); initnet(&N.c,HC,&r); initnet(&N.r,HR,&r); time_t t0=time(0); Nets ref=N;
  for(ROUND=1;ROUND<=td+la;ROUND++){ STAGE=ROUND<=td?1:2; LAMBDA=.7f-.4f*(ROUND<td?ROUND:td)/td; run(playgames); int n=0; for(int t=0;t<NT;t++){ memcpy(S+n,TB[t],sizeof(Sample)*TN[t]); n+=TN[t]; }
    float u=STAGE==1?(float)ROUND/td:(float)(ROUND-td)/la, lr=STAGE==1?.001f*powf(.1f,u):.0006f*powf(.05f,u);
    double l=fit(n,STAGE==1?512:256,lr);
    if(ROUND%20==0||ROUND==td+la){ printf("round %d stage %d: %d positions, squared error %.5f, %lds\n",ROUND,STAGE,n,l,(long)(time(0)-t0)); MA=N; MB=ref; MG=4000; match("now","20 rounds ago"); ref=N; savenets(&N,v[1]); } }
  savenets(&N,v[1]); return 0; }
