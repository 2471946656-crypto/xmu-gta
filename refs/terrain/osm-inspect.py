"""Report nearby nodes and selected ways in the Xiang'an game coordinate frame."""
import argparse
import xml.etree.ElementTree as ET
from pathlib import Path

if __package__:
    from .xiangan_projection import local
else:
    from xiangan_projection import local


def attrs(item):
    return {tag.get('k'): tag.get('v') for tag in item.findall('tag')}


def inspect(path):
    osm = ET.parse(path)
    nodes = {}
    for node in osm.findall('node'):
        x, z = local(float(node.get('lat')), float(node.get('lon')))
        nodes[node.get('id')] = [x, z]
        tags = attrs(node)
        if '东门' in tags.get('name', '') or (abs(x) < 25 and abs(z) < 50):
            print(node.get('id'), tags.get('name'), tags.get('barrier'), f'[{x} {z}]')

    names = ('敬贤', '能源', '运动场', '沙美路', '群贤', '东门', '材料')
    for way in osm.findall('way'):
        tags = attrs(way)
        points = [nodes[nd.get('ref')] for nd in way.findall('nd')]
        if not points:
            continue
        xs, zs = zip(*points)
        if (any(q in tags.get('name', '') for q in names)
                or tags.get('junction') == 'roundabout'
                or ('highway' in tags and min(map(abs, xs)) < 19 and min(zs) < 15)):
            print(way.get('id'), tags.get('name'), tags.get('highway'), tags.get('junction'),
                  f'[{min(xs)} {min(zs)}]', f'[{max(xs)} {max(zs)}]', len(points),
                  points[::max(1, len(points) // 5)][:6])


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('input', nargs='?', type=Path, default=Path(__file__).with_name('east.osm'))
    inspect(cli.parse_args().input)
