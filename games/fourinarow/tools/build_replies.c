/* Works out Titan's replies in its first moves on the Standard grid, for src/replies.js.
 *
 *   gcc -O3 -march=native -pthread -o /tmp/build_replies tools/build_replies.c
 *   /tmp/build_replies                           needs /tmp/book.bin from build_book.c; about 20 minutes on 4 cores
 *   node tools/pack_replies.js /tmp/policy.txt   -> src/replies.js
 *
 * It walks through every game Titan can get into as either player, up to 11 discs. Among the columns that keep the best
 * result it takes the one after which the most replies would be mistakes (up to 8 discs), or the one with the most open
 * fours (from 9). With 11 discs only positions that take more than HARD steps to solve are written.
 */
#define NOMAIN
#include "build_book.c"
/* ---- policy ---- */
static time_t ST;
static int val(u64 me,u64 mask){ /* side to move; no four on the grid yet */
  int n=__builtin_popcountll(mask); if(n==42) return 0; u64 poss=(mask+BOTTOM)&BOARD; if(wins(me,mask)&poss) return 1; return solve(me,mask); }
typedef struct{ u64 me,mask; signed char c; unsigned char multi; }Node;
static Node *nd; static long nn=0, at=0, easy=0;
#define HARD 250000

static int tieset(u64 me,u64 mask,int n,int*cols,int*bestv){ u64 opp=me^mask,poss=(mask+BOTTOM)&BOARD; int v[W],best=-2; for(int c=0;c<W;c++){ v[c]=-3; u64 m=poss&COL(c); if(!m) continue; v[c]=-val(opp,mask|m); if(v[c]>best) best=v[c]; }
  double sc[W],bs=-1; static const int MID[W]={0,1,2,3,2,1,0}; for(int c=0;c<W;c++){ sc[c]=-1; if(v[c]!=best) continue; u64 mk=mask|(poss&COL(c)), me2=me|(poss&COL(c)); int tot=0,bad=0,rb=-best; if(n>=9){ u64 a=wins(me2,mk), b=wins(opp,mk); sc[c]=50+4*__builtin_popcountll(a)-4*__builtin_popcountll(b)+MID[c]; if(n==11&&bs>=0){ sc[c]=-1; continue; } if(sc[c]>bs) bs=sc[c]; continue; } { u64 p2=(mk+BOTTOM)&BOARD; for(int r=0;r<W;r++){ u64 m=p2&COL(r); if(!m) continue; tot++; if(four(opp|m)) continue; int x=-val(me2,mk|m); if(x<rb) bad++; } }
    sc[c]=tot?(double)bad/tot*10+MID[c]*.01:0; if(sc[c]>bs) bs=sc[c]; }
  int k=0; for(int c=0;c<W;c++) if(sc[c]>=0&&sc[c]>=bs-(n<=3?1.5:0.0000001)) cols[k++]=c; *bestv=best; return k; }
static void *pw(void*x){ (void)x; u64*loc=malloc(8<<20); for(;;){ TT=STT; TTM=STTM; long i=__atomic_fetch_add(&at,1,__ATOMIC_RELAXED); if(i>=nn) return 0; Node*q=&nd[i]; if(q->c!=-1) continue; if(__builtin_popcountll(q->mask)==11){ TT=loc; TTM=(1<<20)-1; memset(loc,0,8<<20); NODES=0; int v=solve(q->me,q->mask); TT=STT; TTM=STTM; (void)v; if(NODES<HARD){ __atomic_fetch_add(&easy,1,__ATOMIC_RELAXED); q->c=-4; continue; } } int cols[W],b; int k=tieset(q->me,q->mask,__builtin_popcountll(q->mask),cols,&b); unsigned char m=0; for(int j=0;j<k;j++) m|=1<<cols[j]; q->multi=m; q->c=cols[0]; } }
int main(int ac,char**av){ int bits=29; TTM=(1ULL<<bits)-1; TT=mmap(0,(TTM+1)*8,PROT_READ|PROT_WRITE,MAP_PRIVATE|MAP_ANONYMOUS|MAP_NORESERVE,-1,0); KN=calloc(KNM+1,8); ST=time(0); SETM=(1ULL<<22)-1;
  STT=TT; STTM=TTM;
  FILE*f=fopen("/tmp/book.bin","rb"); u64 r; long k=0; while(fread(&r,8,1,f)==1){ u64 key=r&((1ULL<<56)-1); int v=(int)(r>>56)-1; know(key,v); know(mirror(key),v); k++; } fclose(f); fprintf(stderr,"%ld known\n",k);
  FILE*o=fopen("/tmp/policy.txt","w"); nd=malloc(sizeof(Node)*3000000); Node*nx=malloc(sizeof(Node)*3000000);
  for(int seat=0;seat<2;seat++){ SET=calloc(SETM+1,8); Node*L=nx; long nl=1; Node *Q=malloc(sizeof(Node)*3000000); L[0].me=L[0].mask=0;
    for(int n=0;n<=11;n++){ long nq=0; memset(SET,0,(SETM+1)*8); int titan=(n&1)==seat; long triv=0;
      if(titan){ nn=0; for(long i=0;i<nl;i++){ Node q=L[i]; u64 poss=(q.mask+BOTTOM)&BOARD; u64 w=wins(q.me,q.mask)&poss, b=wins(q.me^q.mask,q.mask)&poss; q.c=-1; if(w){ triv++; q.c=-2; } else if(b){ triv++; q.c=-3; q.multi=0; for(int c=0;c<W;c++) if((b&-b)&COL(c)) q.multi=1<<c; } nd[nn++]=q; }
        at=0; pthread_t T[8]; for(int i=0;i<4;i++) pthread_create(&T[i],0,pw,0); for(int i=0;i<4;i++) pthread_join(T[i],0);
        time_t now=time(0); (void)now; for(long i=0;i<nn;i++) if(nd[i].c>=0) fprintf(o,"%d %d %llu %llu %d\n",seat,n,(unsigned long long)nd[i].me,(unsigned long long)nd[i].mask,nd[i].multi);
        fprintf(stderr,"seat %d n %d nodes %ld trivial %ld easy %ld  %lds\n",seat,n,nn,triv,easy,(long)(now-ST)); fflush(o);
        memcpy(L,nd,nn*sizeof(Node)); nl=nn; }
      for(long i=0;i<nl;i++){ Node q=L[i]; if(titan&&q.c==-2) continue; u64 poss=(q.mask+BOTTOM)&BOARD; for(int c=0;c<W;c++){ if(titan&&!(q.multi>>c&1)) continue; u64 m=poss&COL(c); if(!m||four(q.me|m)) continue; Node z; z.me=q.me^q.mask; z.mask=q.mask|m; u64 key=z.me+z.mask, mk=mirror(key); if(mk<key){ z.me=mirror(z.me); z.mask=mirror(z.mask); key=mk; } if(setadd(key)) Q[nq++]=z; } }
      memcpy(L,Q,nq*sizeof(Node)); nl=nq; } }
  fclose(o); return 0; }
