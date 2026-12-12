N = dict(lean=0,hipL=0,kneeL=0,ankleL=0,hipR=0,kneeR=0,ankleR=0,shL=0,elL=-10,shR=0,elR=-10,ground=1)
def P(**k): d=dict(N); d.update(k); return d
SIDE='az=75&d=6.4&ty=0.45&cy=0.6'
LOW='az=75&d=6.0&ty=0.35&cy=0.9'
F = {
 'plank': (LOW,[P(lean=78,shL=-82,shR=-82,elL=-95,elR=-95,ankleL=-55,ankleR=-55)]),
 'side-plank': ('az=0&d=6.0&ty=0.45&cy=0.6',[P(roll=72,abR=72,elR=-95,shR=-5,abL=-10,shL=0,elL=-20)]),
 'dead-bug': (LOW,[P(lean=-90,shL=-90,shR=-90,elL=0,elR=0,hipL=-90,kneeL=90,hipR=-90,kneeR=90,ankleL=-10,ankleR=-10),
                   P(lean=-90,shL=-175,shR=-90,elL=0,elR=0,hipL=-90,kneeL=90,hipR=-12,kneeR=0,ankleL=-10,ankleR=-10)]),
 'glute-bridge': (LOW,[P(lean=-90,hipL=-55,kneeL=110,hipR=-55,kneeR=110,ankleL=-25,ankleR=-25,shL=10,shR=10,elL=0,elR=0),
                       P(lean=-112,hipL=0,kneeL=105,hipR=0,kneeR=105,ankleL=-5,ankleR=-5,shL=-15,shR=-15,elL=0,elR=0)]),
 'bird-dog': (LOW,[P(lean=88,shL=-88,shR=-88,elL=0,elR=0,hipL=-88,kneeL=88,hipR=-88,kneeR=88,ankleL=40,ankleR=40),
                   P(lean=88,shL=-88,shR=-178,elL=0,elR=0,hipL=-88,kneeL=88,hipR=0,kneeR=0,ankleL=40,ankleR=30)]),
 'figure-4': (LOW,[P(lean=-90,hipL=-110,kneeL=95,hipR=-75,kneeR=105,habR=35,ankleL=-10,ankleR=-10,shL=-60,shR=-60,elL=-70,elR=-70)]),
 'lying-hamstring': (LOW,[P(lean=-90,hipR=-88,kneeR=5,ankleR=-15,shL=-70,shR=-70,elL=-60,elR=-60)]),
 'standing-quad': ('az=115&d=6.4&ty=0.45&cy=0.6',[P(hipR=12,kneeR=145,ankleR=30,shR=35,elR=-30,shL=-80,elL=-10)]),
 'hip-flexor': (SIDE,[P(hipL=-90,kneeL=90,hipR=25,kneeR=115,ankleR=30,shL=15,shR=15,elL=-110,elR=-110)]),
 'calf': (SIDE,[P(lean=18,hipL=-22,kneeL=25,hipR=22,kneeR=0,ankleR=-22,ankleL=-10,shL=-75,shR=-75,elL=-25,elR=-25)]),
 'swimmers': (LOW,[P(lean=86,shL=-185,shR=-165,elL=0,elR=0,hipL=12,hipR=-4,kneeL=0,kneeR=0,ankleL=40,ankleR=40),
                   P(lean=86,shL=-165,shR=-185,elL=0,elR=0,hipL=-4,hipR=12,kneeL=0,kneeR=0,ankleL=40,ankleR=40)]),
 'reverse-plank': (LOW,[P(lean=0,shL=28,shR=28,elL=0,elR=0,hipL=-90,kneeL=0,hipR=-90,kneeR=0,ankleL=20,ankleR=20),
                        P(lean=-72,shL=72,shR=72,elL=0,elR=0,ankleL=30,ankleR=30)]),
}
