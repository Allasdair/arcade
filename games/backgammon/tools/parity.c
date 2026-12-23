/* Writes tests/fixtures/parity.json: positions from self-play with the full (unrounded) networks' choice, so the tests can
   check that the page's rules agree and its rounded numbers choose the same play.
   gcc -O3 -march=native -ffast-math -o parity parity.c -lm && ./parity nets.bin 1500 > ../tests/fixtures/parity.json */
#include "bg.h"
static void posid(const Pos *p, char *s){ static const char B[]="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"; uint8_t b[84]={0}; int k=0; for(int i=0;i<50;i++){ int n=i<25?p->x[i]:p->o[i-25]; while(n--) b[k++]=1; b[k++]=0; }
  for(int i=0;i<14;i++){ int v=0; for(int j=0;j<6;j++) v=v*2+b[i*6+j]; s[i]=B[v]; } s[14]=0; }
int main(int c, char **v){ static Nets N; if(c<3||!loadnets(&N,v[1])) return 1; bearoff_build(); int want=atoi(v[2]), n=0; Plays *L=malloc(sizeof *L); Rng r=rseed(99,1); printf("[");
  while(n<want){ Pos p; startpos(&p); for(int ply=0;ply<300&&n<want;ply++){ int d=rdie(&r), e=rdie(&r); genplays(&p,d,e,L); int i=L->n>1?bestplay(&N,L,0,0,0):0;
      if(rnext(&r)%7==0){ char a[15], b[15]; float y[NO]; posid(&p,a); posid(&L->p[i],b); evalpos(&N,&p,y); printf("%s[\"%s\",%d,%d,%d,\"%s\",%.4f,%.4f,%.4f]",n?",\n":"",a,d,e,L->n,b,y[0],y[1],y[3]); n++; }
      if(rnext(&r)%5==0&&L->n>1) i=rnext(&r)%L->n; p=swapped(&L->p[i]); if(!npieces(p.o)) break; } }
  printf("]\n"); return 0; }
