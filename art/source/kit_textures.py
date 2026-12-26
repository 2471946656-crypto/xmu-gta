"""Original paired leaflets, waxy leaves and pinnate fronds for XmuKit.

Run with the host Python and requirements-dev.txt. No photo inputs. Coordinates
are in 1024 px card space; the petiole starts at the midpoint of the lower edge.
"""
from math import cos, sin, pi, tau
from pathlib import Path
from random import Random

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt

OUT = Path(__file__).resolve().parents[2] / 'public/materials'
SIZE = 1024
SCALE = 2
BASE = complex(512, 1023)


def xy(v):
    return round(v.real*SCALE), round(v.imag*SCALE)


def tone(color, k):
    return tuple(min(255, round(c*k)) for c in color)


def turn(theta):
    return complex(cos(theta), sin(theta))


class Spray:
    def __init__(self, seed):
        self.img = Image.new('RGBA', (SIZE*SCALE, SIZE*SCALE))
        self.pen = ImageDraw.Draw(self.img)
        self.rng = Random(seed)

    def save(self, key):
        # Extend RGB only. With exact=True, WebP retains edge colours even
        # where alpha is zero, so downsampling doesn't darken the silhouette.
        data = np.array(self.img.resize((SIZE, SIZE), Image.Resampling.LANCZOS))
        y, x = distance_transform_edt(data[:, :, 3] < 128,
                                     return_distances=False, return_indices=True)
        data[:, :, :3] = data[y, x, :3]
        path = OUT / ('kit-'+key+'.webp')
        Image.fromarray(data).save(path, quality=91, method=5, exact=True)
        check = np.asarray(Image.open(path).convert('RGBA'))
        assert np.array_equal(data[:, :, 3], check[:, :, 3])
        assert check[:, :, :3].max(axis=2).min() > 0
        print(key, path.stat().st_size, 'coverage', round(np.mean(check[:, :, 3] > 86), 3))

    def line(self, a, b, color, width):
        self.pen.line([xy(a), xy(b)], color, round(width*SCALE))

    def blade(self, a, b, radius, color, curl=0, veins=False):
        # The midrib separates a shaded and a sunlit side on each blade.
        step = b-a
        side = 1j*step/abs(step)
        mid = [a+step*(t/10)+side*curl*sin(pi*t/10) for t in range(11)]
        for s in [-1, 1]:
            edge = [p+side*s*radius*sin(pi*t/10)**.8*(1.18-.041*t)
                    for t, p in enumerate(mid)]
            self.pen.polygon(list(map(xy, mid+edge[::-1])), tone(color, 1+.14*s))
            if veins:
                for i in (2, 4, 6):
                    self.line(mid[i], edge[i+2], tone(color, 1.19), 1.3)
        if veins:
            self.pen.line(list(map(xy, mid)), tone(color, 1.4), 3)

    def delonix(self):
        # Several axes per card, then paired pinnae and opposite tiny leaflets.
        tips = []
        r = self.rng.uniform
        for k in (0, -2, 2, 1, -1):
            p = BASE+complex(0, -abs(k)*43)
            end = complex(512+k*193, 33+137*abs(k)**1.85)
            self.line(BASE, p, (115, 97, 48), 9)
            self.line(p, end, (116, 123, 48), 5)
            u = (end-p)/abs(end-p)
            n = round(abs(end-p)/58)
            for j in range(n):
                t = (j+.5)/n
                a = p+(end-p)*t
                for s in [-1, 1]:
                    length = (49+107*sin(pi*t)**.65)*r(.84, 1.16)
                    if abs(k) == 2:
                        length *= .71
                    v = u*turn(s*r(.92, 1.41))
                    b = a+length*v
                    self.line(a, b, (115, 142, 56), 2.6)
                    base = tone((85, 137, 42), r(.63, 1.23))
                    count = max(4, int(length/10))
                    for i in range(count):
                        q = a+(b-a)*(i+.5)/count
                        for side in [-1, 1]:
                            tip = q+v*turn(side*1.14)*r(22, 33)
                            self.blade(q, tip, r(3.2, 5.2), tone(base, r(.84, 1.17)))
                if j in (n-2, n//2):
                    tips.append(a)
        self.save('foliage-delonix')
        for node in tips:
            for _ in range(8):
                p = node+turn(r(0, tau))*r(5, 80)
                self.line(node, p, (126, 114, 55), 3)
                a = r(0, tau)
                for i in range(5):
                    color = self.rng.choice([(215, 43, 19), (240, 75, 24), (248, 119, 41)])
                    self.blade(p, p+turn(a+i*tau/5)*r(20, 41), r(10, 17), color)
                self.pen.ellipse((xy(p-5-5j), xy(p+5+5j)), (255, 201, 53))
        self.save('delonix-bloom')

    def broadleaf(self, shrub):
        r = self.rng.uniform
        for k in (0, -2, 2, -1, 1):
            p = BASE+complex(k*r(4, 18), -abs(k)*92)
            end = complex(512+k*158, 157+abs(k)*153)
            self.line(BASE, p, (90, 71, 37), 16)
            self.line(p, end, (110, 88, 47), 8)
            u = (end-p)/abs(end-p)
            for i in range(12):
                a = p+(end-p)*((i+.5)/12)
                side = (-1)**i
                b = a+u*turn(side*r(.7, 1.42))*r(30, 86)
                self.line(a, b, (87, 99, 32), 4)
                for offset in [-.4, .48]:
                    v = u*turn(side*(r(.58, 1.32)+offset))*r(95, 142)
                    base = (99, 147, 31) if shrub else (51, 109, 54)
                    color = tone(base, r(.67, 1.24)+i*.014)
                    self.blade(b, b+v, r(29, 46), color, r(-23, 23), True)
        self.save('foliage-shrub' if shrub else 'foliage-camphor')

    def palm(self):
        r = self.rng.uniform
        for i in range(51):
            t = (i+.5)/51
            p = BASE-1005j*t
            width = (80+405*sin(pi*t)**.63)*r(.84, 1)
            for s in [-1, 1]:
                q = p+complex(width*s, r(-.49, -.12)*width)
                self.blade(p, q, r(6.5, 13), tone((79, 131, 45), r(.56, 1.18)), 26*s)
        self.blade(BASE+4j, 512+3j, 14, (159, 168, 75))
        self.save('palm-frond')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    Spray(37).delonix()
    Spray(41).broadleaf(False)
    Spray(43).broadleaf(True)
    Spray(45).palm()
