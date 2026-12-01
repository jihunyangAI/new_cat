"""클립 검수용: 각 클립에서 프레임 6장을 뽑아 한 줄로 붙인다. 사용법: python tools/strip.py out.png clip1.mp4 clip2.mp4 ..."""
import sys, cv2, numpy as np
rows=[]
for f in sys.argv[2:]:
    cap=cv2.VideoCapture(f); n=int(cap.get(cv2.CAP_PROP_FRAME_COUNT)); fr=[]
    for i in np.linspace(0,n-1,6).astype(int):
        cap.set(cv2.CAP_PROP_POS_FRAMES,int(i)); ok,im=cap.read()
        im=im[:im.shape[0]//2] if im.shape[0]>im.shape[1]*1.5 else im
        fr.append(cv2.resize(im,(180,240)))
    row=np.hstack(fr); cv2.putText(row,f.split('/')[-1][:30],(4,16),0,0.5,(0,0,255),1); rows.append(row)
cv2.imwrite(sys.argv[1],np.vstack(rows))
