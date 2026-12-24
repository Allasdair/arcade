/* Solves the early positions of the Standard grid (7 x 6) for src/book.js.
 *
 *   gcc -O3 -march=native -pthread -o /tmp/build_book tools/build_book.c
 *   /tmp/build_book /tmp/book.bin [threads] [table size as a power of two]
 *   node tools/pack_book.js /tmp/book.bin        -> src/book.js
 *
 * It lists every position a game can reach with up to 8 discs, and with exactly 10, that has no immediate threat (nobody
 * can complete four with the next disc), counting mirror images once. Each is solved to win, draw or loss for the side to
 * move. Output: one 8-byte record per position: the key in the low 56 bits, the result + 1 (0 loss, 1 draw, 2 win) in the
 * top byte.
 *
 * The solver is our own: alpha-beta over {loss, draw, win} on bitboards (7 bits a column, one spare on top), looking only
 * at moves that don't lose at once, most threats first, with one big shared table of results.
 */
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <pthread.h>
#include <time.h>
#include <sys/mman.h>
typedef uint64_t u64;
#define W 7
#define H 6
#define H1 7
#define COL(c) (((1ULL<<H)-1)<<((c)*H1))
#define BOT(c) (1ULL<<((c)*H1))
static const u64 BOTTOM=BOT(0)|BOT(1)|BOT(2)|BOT(3)|BOT(4)|BOT(5)|BOT(6);
static const u64 BOARD=BOTTOM*((1ULL<<H)-1);
/* rows 2, 4, 6 (counting from 1): what the second player of each pair gets by always answering on top */
static const u64 EVENROWS=BOTTOM*0x2AULL;

/* empty spaces that complete four for p */
static inline u64 wins(u64 p,u64 mask){
  u64 r=(p<<1)&(p<<2)&(p<<3), q; int s;
  #define DIR(S) s=S; q=(p<<s)&(p<<2*s); r|=q&(p<<3*s); r|=q&(p>>s); q=(p>>s)&(p>>2*s); r|=q&(p<<s); r|=q&(p>>3*s);
  DIR(H1) DIR(H1-1) DIR(H1+1)
  #undef DIR
  return r&(BOARD^mask); }
static inline int four(u64 p){ u64 m;
  m=p&(p>>H1); if(m&(m>>2*H1)) return 1; m=p&(p>>(H1-1)); if(m&(m>>2*(H1-1))) return 1;
  m=p&(p>>(H1+1)); if(m&(m>>2*(H1+1))) return 1; m=p&(p>>1); return (m&(m>>2))!=0; }
static inline u64 mirror(u64 k){ u64 r=0; for(int c=0;c<W;c++){ r=(r<<H1)|(k&127); k>>=H1; } return r; }

/* shared table: key (49 bits) << 4 | (lower + 1) << 2 | (upper + 1); one word, so threads need no locks */
static __thread u64 *TT, TTM; static u64 *STT, STTM; static __thread long NODES;
static inline u64 slot(u64 k){ return ((k*0x9E3779B97F4A7C15ULL)>>17)&TTM; }
static inline void put(u64 k,int lo,int hi){ TT[slot(k)]=(k<<4)|((u64)(lo+1)<<2)|(u64)(hi+1); }

/* results already known for certain, in a table of their own that nothing overwrites: (key + 1) << 2 | (result + 1) */
static u64 *KN, KNM=(1ULL<<22)-1;
static void know(u64 k,int v){ u64 i=(k*0x9E3779B97F4A7C15ULL>>20)&KNM, x=(k+1)<<2|(u64)(v+1), z=0; while(!__atomic_compare_exchange_n(&KN[i],&z,x,0,__ATOMIC_RELAXED,__ATOMIC_RELAXED)){ if(z>>2==k+1) return; i=(i+1)&KNM; z=0; } }
static inline int known(u64 k){ u64 i=(k*0x9E3779B97F4A7C15ULL>>20)&KNM, t; while((t=__atomic_load_n(&KN[i],__ATOMIC_RELAXED))){ if(t>>2==k+1) return (int)(t&3)-1; i=(i+1)&KNM; } return 9; }

#define ETC 28
static int search(u64 me,u64 mask,int n,int a,int b){ /* me to move, no immediate win for me */
  NODES++; if(n>=W*H) return 0;
  u64 opp=me^mask, poss=(mask+BOTTOM)&BOARD, ow=wins(opp,mask), forced=poss&ow;
  if(forced){ if(forced&(forced-1)) return -1; poss=forced; }
  poss&=~(ow>>1); if(!poss) return -1;
  if(n>=W*H-2) return 0;
  /* every column has an even number of spaces left: the other side can always answer on top */
  if(!(n&1)){ u64 e=BOARD^mask, od=((mask+BOTTOM)&BOARD)&EVENROWS;
    if(!od&&!four(me|(e&~EVENROWS))){ if(four(opp|(e&EVENROWS))) return -1; if(b>0){ b=0; if(a>=b) return 0; } } }
  /* a side with no four left even in every empty space can't win */
  if(n>=16){ u64 e=BOARD^mask; if(!four(me|e)){ if(!four(opp|e)) return 0; if(b>0){ b=0; if(a>=b) return 0; } } else if(a<0&&!four(opp|e)){ a=0; if(a>=b) return 0; } }
  u64 key=me+mask; if(n<=10){ int v=known(key); if(v!=9) return v; }
  u64 t=TT[slot(key)]; int hi=1;
  if((t>>4)==key){ int lo=(int)((t>>2)&3)-1; hi=(int)(t&3)-1; if(lo>=b) return lo; if(hi<=a) return hi; if(lo>a) a=lo; if(hi<b) b=hi; if(a>=b) return a; }
  /* does a move already have a good enough result in the table? */
  if(n<ETC){ u64 ks[W]; int c=0; for(u64 q=poss;q;q&=q-1){ ks[c]=opp+(mask|(q&-q)); __builtin_prefetch(&TT[slot(ks[c])]); c++; }
    for(int i=0;i<c;i++){ u64 tt=TT[slot(ks[i])]; if((tt>>4)==ks[i]){ int v=1-(int)(tt&3); if(v>=b) return v; } } }
  int a0=a, best=-1; u64 mv[W]; int sc[W], k=0; static const int ORD[W]={3,2,4,1,5,0,6};
  for(int i=0;i<W;i++){ u64 m=poss&COL(ORD[i]); if(!m) continue; int s=__builtin_popcountll(wins(me|m,mask)), j=k++; while(j>0&&sc[j-1]<s){ sc[j]=sc[j-1]; mv[j]=mv[j-1]; j--; } sc[j]=s; mv[j]=m; }
  for(int i=0;i<k;i++){ int v=-search(opp,mask|mv[i],n+1,-b,-a); if(v>best) best=v; if(v>a) a=v; if(a>=b) break; }
  /* best is exact inside (a0, b), a lower bound at b, an upper bound at a0 */
  if(best>=b) put(key,best,hi<best?best:hi); else if(best<=a0) put(key,-1,best); else put(key,best,best);
  return best; }

static int solve(u64 me,u64 mask){ int n=__builtin_popcountll(mask), v=search(me,mask,n,0,1); if(v>0) return 1; return search(me,mask,n,-1,0)<0?-1:0; }

/* every position with n discs and no immediate threat, one of each mirror pair */
typedef struct{ u64 me,mask; }Pos;
static u64 *SET; static u64 SETM; 
static int setadd(u64 k){ u64 i=(k*0x9E3779B97F4A7C15ULL>>20)&SETM; k++; while(SET[i]){ if(SET[i]==k) return 0; i=(i+1)&SETM; } SET[i]=k; return 1; }
static Pos *jobs; static signed char *res; static long nj=0, cur=0; static pthread_mutex_t mu=PTHREAD_MUTEX_INITIALIZER;
static char CK[512]; static time_t T0;
static void *work(void*x){ (void)x; TT=STT; TTM=STTM; for(;;){ pthread_mutex_lock(&mu); long i=cur; cur+=32; pthread_mutex_unlock(&mu); if(i>=nj) return 0;
    for(long j=i;j<i+32&&j<nj;j++) if(res[j]==9){ u64 k=jobs[j].me+jobs[j].mask; res[j]=(signed char)solve(jobs[j].me,jobs[j].mask); know(k,res[j]); know(mirror(k),res[j]); }
    if(i%4096==0){ fprintf(stderr,"%ld / %ld  %ld s\n",i,nj,(long)(time(0)-T0)); FILE*f=fopen(CK,"wb"); if(f){ fwrite(res,1,nj,f); fclose(f); } } } }
static int cmp(const void*a,const void*b){ u64 x=((const Pos*)a)->me+((const Pos*)a)->mask, y=((const Pos*)b)->me+((const Pos*)b)->mask; return x<y?-1:x>y; }
#ifndef NOMAIN
int main(int ac,char**av){ const char*out=ac>1?av[1]:"/tmp/book.bin"; int th=ac>2?atoi(av[2]):4, bits=ac>3?atoi(av[3]):28;
  TTM=(1ULL<<bits)-1; TT=mmap(0,(TTM+1)*8,PROT_READ|PROT_WRITE,MAP_PRIVATE|MAP_ANONYMOUS|MAP_NORESERVE,-1,0); if(TT==MAP_FAILED) return 1; STT=TT; STTM=TTM; madvise(TT,(TTM+1)*8,MADV_HUGEPAGE); SETM=(1ULL<<22)-1; KN=calloc(KNM+1,8); SET=calloc(SETM+1,8); jobs=malloc(sizeof(Pos)*2000000);
  Pos *L=malloc(sizeof(Pos)*4000000), *N=malloc(sizeof(Pos)*4000000); long nl=1; L[0].me=L[0].mask=0; int DEP[]={10,8,7,6,5,4,3,2,1,0};
  long start[12]={0}, cnt[12]={0}; Pos *keep=malloc(sizeof(Pos)*2000000); long nk=0;
  for(int d=0;d<=10;d++){ start[d]=nk;
    for(long i=0;i<nl;i++){ u64 p=(L[i].mask+BOTTOM)&BOARD; if((wins(L[i].me,L[i].mask)|wins(L[i].me^L[i].mask,L[i].mask))&p) continue; if(d!=9) keep[nk++]=L[i]; cnt[d]++; }
    if(d==10) break;
    memset(SET,0,(SETM+1)*8); long nn=0;
    for(long i=0;i<nl;i++){ u64 p=(L[i].mask+BOTTOM)&BOARD; for(int c=0;c<W;c++){ u64 m=p&COL(c); if(!m) continue; if(four(L[i].me|m)) continue;
        u64 opp=L[i].me^L[i].mask, mk=L[i].mask|m, k=opp+mk, r=mirror(k); Pos q={opp,mk}; if(r<k){ q.me=mirror(opp); q.mask=mirror(mk); k=r; } if(setadd(k)) N[nn++]=q; } }
    Pos*t=L; L=N; N=t; nl=nn; }
  for(int d=0;d<=10;d++) fprintf(stderr,"%d discs: %ld unforced\n",d,cnt[d]);
  /* deepest first: the shallower positions then mostly read the table */
  for(int z=0;z<10;z++){ int d=DEP[z]; if(!cnt[d]) continue; long s=nj; for(long i=0;i<cnt[d];i++) jobs[nj++]=keep[start[d]+i]; qsort(jobs+s,nj-s,sizeof(Pos),cmp); }
  /* results so far are kept in <out>.part, so an interrupted run picks up where it was */
  T0=time(0); snprintf(CK,sizeof CK,"%s.part",out); res=malloc(nj); memset(res,9,nj); FILE*pf=fopen(CK,"rb"); if(pf){ long got=(long)fread(res,1,nj,pf); fclose(pf); fprintf(stderr,"resumed (%ld)\n",got);
    for(long i=0;i<nj;i++) if(res[i]!=9){ u64 k=jobs[i].me+jobs[i].mask; know(k,res[i]); know(mirror(k),res[i]); } }
  pthread_t T[64]; for(int i=0;i<th;i++) pthread_create(&T[i],0,work,0); for(int i=0;i<th;i++) pthread_join(T[i],0);
  long w[3]={0}; for(long i=0;i<nj;i++) if(__builtin_popcountll(jobs[i].mask)==8) w[res[i]+1]++;
  fprintf(stderr,"8 discs: win %ld draw %ld loss %ld\n",w[2],w[1],w[0]);
  FILE*f=fopen(out,"wb"); for(long i=0;i<nj;i++){ u64 r=(jobs[i].me+jobs[i].mask)|((u64)(res[i]+1)<<56); fwrite(&r,8,1,f); } fclose(f); return 0; }
#endif
