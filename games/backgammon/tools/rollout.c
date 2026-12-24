/* Finds puzzle positions in self-play and checks their answers by playing them out.

   gcc -O3 -march=native -ffast-math -pthread -o rollout rollout.c -lm
   ./rollout nets.bin plays <seed> <games>     one JSON line per position with a clear best play
   ./rollout nets.bin cube  <seed> <games>     one JSON line per position with its winning chances, for cube puzzles
   ./rollout nets.bin check < lines            replays stored positions with other dice (a fresh check of the bank)

   Each candidate is played out 1,296 times with the same dice for every candidate: the first two rolls run through all
   36 x 36 combinations, the rest are random, and after 10 rolls the network (or the exact bear-off table) judges the
   position. tools/build_puzzles.js turns the lines into src/puzzles.js. */
#include "bg.h"
#include <pthread.h>
#define NT 4
#define TRIALS 1296
#define DEEP 10
static Nets N; static uint64_t SEED=1; static int GAMES=1000, CUBE=0; static pthread_mutex_t MU=PTHREAD_MUTEX_INITIALIZER;

/* average chances for the player who has just moved into p (the opponent is on roll) */
static void rollout(const Pos *p, uint64_t seed, float *out, double *sd, Plays *L){ double t[NO]={0}, s2=0;
  for(int k=0;k<TRIALS;k++){ Rng r=rseed(seed,k); Pos q=*p; float y[NO], z[NO]; int turn=0; /* q: seen by the player on roll */
    while(npieces(q.o)&&turn<DEEP){ int d,e; if(turn==0){ d=k%6+1; e=k/6%6+1; } else if(turn==1){ d=k/36%6+1; e=k/216+1; } else { d=rdie(&r); e=rdie(&r); } if(d<e){ int x=d; d=e; e=x; }
      genplays(&q,d,e,L); int i=bestplay(&N,L,0,0,0); q=swapped(&L->p[i]); turn++; }
    evalpos(&N,&q,y); if(turn%2==0){ flip(y,z); memcpy(y,z,sizeof y); } double e=equity(y); s2+=e*e; for(int o=0;o<NO;o++) t[o]+=y[o]; }
  for(int o=0;o<NO;o++) out[o]=t[o]/TRIALS; double m=equity(out); if(sd) *sd=sqrt((s2/TRIALS-m*m)/TRIALS); }

/* the same 14-character ids as posId() in src/engine.js; `me` is written as side 0 */
static void posid(const Pos *p, char *s){ static const char B[]="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"; uint8_t b[84]={0}; int k=0; for(int i=0;i<50;i++){ int n=i<25?p->x[i]:p->o[i-25]; while(n--) b[k++]=1; b[k++]=0; }
  for(int i=0;i<14;i++){ int v=0; for(int j=0;j<6;j++) v=v*2+b[i*6+j]; s[i]=B[v]; } s[14]=0; }
static int posfrom(const char *s, Pos *p){ static const char B[]="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"; memset(p,0,sizeof *p); int k=0; for(int i=0;i<14;i++){ const char *c=strchr(B,s[i]); if(!c) return 0; int v=(int)(c-B); for(int j=5;j>=0&&k<50;j--){ if(v>>j&1){ if(k<25) p->x[k]++; else p->o[k-25]++; } else k++; } } return k==50; }

typedef struct { int i; float e; } Cand;
static int cmp(const void *a, const void *b){ float x=((const Cand*)a)->e, y=((const Cand*)b)->e; return x<y?1:x>y?-1:0; }
static char theme(const Pos *p, const Pos *best, const Cand *c, int n, const Plays *A, int ply){ /* best and A: seen by the mover */
  if(ply<4) return 'O'; if(rear(p->x)<6) return 'E'; if(best->o[24]>p->o[24]) return 'H';
  int s0=hitrolls(best->o,best->x), more=0; for(int i=1;i<n;i++) if(c[0].e-c[i].e>=.06f&&hitrolls(A->p[c[i].i].o,A->p[c[i].i].x)>=s0+3) more++; if(more&&contact(best)) return 'S';
  for(int i=2;i<24;i++) if(best->x[i]>=2&&p->x[i]<2&&(i<11||i>17)) return 'B';
  int a=0,b=0; for(int i=18;i<25;i++){ a+=p->x[i]; b+=best->x[i]; } return b<a?'H':0; }

static void *work(void *arg){ long t=(long)arg; Plays *A=malloc(sizeof *A), *L=malloc(sizeof *L); float (*Y)[NO]=malloc(sizeof(float)*NO*16);
  for(int g=(int)t;g<GAMES;g+=NT){ Rng r=rseed(SEED*7919+(CUBE?5:3),g); Pos p; startpos(&p); int d,e; do{ d=rdie(&r); e=rdie(&r); }while(d==e); char had[128]={0}; int lastcube=-9;
    for(int ply=0;ply<300;ply++){
      if(CUBE&&ply>5&&ply-lastcube>8){ float y[NO]; evalpos(&N,&p,y); if(y[0]>.55f&&y[0]<.88f&&rnext(&r)%3==0){ Pos q=swapped(&p); /* the player on roll in p is "the opponent on roll" after swapping */
          (void)q; double sd; float z[NO], w[NO]; rollout(&p,rnext(&r),z,&sd,L); flip(z,w); char id[15]; posid(&p,id); pthread_mutex_lock(&MU); printf("{\"g\":%d,\"ply\":%d,\"p\":\"%s\",\"y\":[%.4f,%.4f,%.4f,%.4f,%.4f],\"sd\":%.4f}\n",g,ply,id,w[0],w[1],w[2],w[3],w[4],sd); pthread_mutex_unlock(&MU); lastcube=ply; } }
      genplays(&p,d,e,A); int pick=0;
      if(!CUBE&&A->n>2&&A->n<400){ Cand c[MAXPLAYS]; float y[NO], z[NO]; for(int i=0;i<A->n;i++){ Pos q=swapped(&A->p[i]); evalpos(&N,&q,y); flip(y,z); c[i].i=i; c[i].e=equity(z); } qsort(c,A->n,sizeof *c,cmp); pick=c[0].i;
        int n=0; while(n<A->n&&n<9&&c[0].e-c[n].e<.35f) n++;
        if(fabsf(c[0].e)<1.5f&&n>1&&npieces(A->p[pick].x)){ for(int i=0;i<n;i++){ Pos q=swapped(&A->p[c[i].i]); lookahead(&N,&q,y,L); flip(y,z); c[i].e=equity(z); } qsort(c,n,sizeof *c,cmp);
          int ok=1, near=0; for(int i=1;i<n;i++){ float l=c[0].e-c[i].e; if(l>.012f&&l<.05f) ok=0; if(l<=.012f) near++; } if(near>2||near==n-1) ok=0;
          char th=ok?theme(&p,&A->p[c[0].i],c,n,A,ply):0; if(ok&&th&&!had[(int)th]){ int m=0; while(m<n&&m<8&&c[0].e-c[m].e<.16f) m++; if(m<2) m=2; uint64_t sd0=rnext(&r); double sd=0; Cand v[16]; for(int i=0;i<m;i++){ Pos q=swapped(&A->p[c[i].i]); double s; rollout(&q,sd0,Y[i],&s,L); v[i].i=c[i].i; v[i].e=equity(Y[i]); if(s>sd) sd=s; }
              for(int i=m;i<n;i++) v[i]=c[i]; qsort(v,m,sizeof *v,cmp); for(int i=1;i<m;i++){ float l=v[0].e-v[i].e; if(l>.02f&&l<.06f) ok=0; } if(v[0].e-v[m-1].e<.06f) ok=0;
              if(ok&&(th=theme(&p,&A->p[v[0].i],v,m,A,ply))&&!had[(int)th]){ had[(int)th]=1; char id[15]; posid(&p,id); pthread_mutex_lock(&MU); printf("{\"g\":%d,\"ply\":%d,\"p\":\"%s\",\"d\":[%d,%d],\"th\":\"%c\",\"n\":%d,\"sd\":%.4f,\"c\":[",g,ply,id,d,e,th,A->n,sd);
                for(int i=0;i<m;i++){ posid(&A->p[v[i].i],id); printf("%s[\"%s\",%.4f]",i?",":"",id,v[i].e); } printf("]}\n"); pthread_mutex_unlock(&MU); } } } }
      else if(A->n>1) pick=bestplay(&N,A,0,0,0);
      if(rnext(&r)%8==0&&A->n>1) pick=bestplay(&N,A,0,.1f,&r); /* now and then a human sort of play, for variety */
      p=swapped(&A->p[pick]); if(!npieces(p.o)) break; d=rdie(&r); e=rdie(&r); } }
  free(A); free(L); free(Y); return 0; }
/* check: "<position after the play, mover as side 0> <seed>" per line -> equity for the mover */
static void check(void){ char id[32]; unsigned long long s; Plays *L=malloc(sizeof *L); while(scanf("%31s %llu",id,&s)==2){ Pos p; if(!posfrom(id,&p)) return; Pos q=swapped(&p); float y[NO]; rollout(&q,s,y,0,L); printf("%.4f %.4f %.4f %.4f %.4f %.4f\n",equity(y),y[0],y[1],y[2],y[3],y[4]); } }
int main(int c, char **v){ if(c<3||!loadnets(&N,v[1])) return 1; bearoff_build(); if(!strcmp(v[2],"check")){ check(); return 0; } CUBE=!strcmp(v[2],"cube"); if(c>3) SEED=strtoull(v[3],0,10); if(c>4) GAMES=atoi(v[4]);
  pthread_t th[NT]; for(long t=0;t<NT;t++) pthread_create(&th[t],0,work,(void*)t); for(int t=0;t<NT;t++) pthread_join(th[t],0); return 0; }
