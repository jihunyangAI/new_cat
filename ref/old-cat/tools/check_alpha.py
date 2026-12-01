"""알파 패킹 클립 검수: 가장자리 알파 누수 + 몸 밖 얼룩(작은 조각) 프레임 수를 센다."""
import sys, cv2, numpy as np
from scipy import ndimage
for f in sys.argv[1:]:
    cap=cv2.VideoCapture(f); n=0; edge=0; specks=0
    while True:
        ok,im=cap.read()
        if not ok: break
        a=im[im.shape[0]//2:,:,0]; n+=1
        if max(a[:8].max(),a[-8:].max(),a[:,:8].max(),a[:,-8:].max())>20: edge+=1
        lab,k=ndimage.label(a>40)
        if k>1:
            s=ndimage.sum(a>40,lab,range(1,k+1)); s=sorted(s)[:-1]
            if sum(x for x in s if x>30)>200: specks+=1
    print(f"{f.split('/')[-1]:28s} frames={n} edge_leak={edge} speck_frames={specks}")
