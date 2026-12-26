"""Local measurements only. GPU in-use is system-wide, never billed as a second RAM pool."""
import os,sys,re,json,shutil,subprocess,ctypes,platform
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
WORK=ROOT/'.work'
GIB=1<<30;MIB=1<<20
def out(*cmd):
 try:return subprocess.check_output(cmd,timeout=8,stderr=subprocess.DEVNULL).decode().strip()
 except Exception:return ''
def ctl(k,default=0):
 return int(out('sysctl','-n',k) or default)
def gpu_stats():
 if sys.platform!='darwin':return {}
 text=out('ioreg','-r','-c','IOAccelerator','-l')
 data=re.search(r'"PerformanceStatistics" = \{([^\n]+)',text)
 if not data:return {}
 values={k:int(v) for k,v in re.findall(r'"([^"]+)"=(\d+)',data[1])}
 return dict(gpu_in_use=values.get('In use system memory'),gpu_allocated=values.get('Alloc system memory'),gpu_pct=values.get('Device Utilization %'))
def metal():
 if sys.platform!='darwin':return {}
 try:
  objc=ctypes.CDLL('/usr/lib/libobjc.A.dylib')
  lib=ctypes.CDLL('/System/Library/Frameworks/Metal.framework/Metal')
  ptr=ctypes.c_void_p;lib.MTLCreateSystemDefaultDevice.restype=ptr
  dev=lib.MTLCreateSystemDefaultDevice()
  if not dev:return {}
  objc.sel_registerName.restype=ptr;objc.sel_registerName.argtypes=[ctypes.c_char_p]
  def call(name,rt=ctypes.c_uint64):
   fn=ctypes.CFUNCTYPE(rt,ptr,ptr)(('objc_msgSend',objc))
   return fn(dev,objc.sel_registerName(name.encode()))
  stats=dict(unified=bool(call('hasUnifiedMemory',ctypes.c_bool)),recommended=call('recommendedMaxWorkingSetSize'),process_metal_allocation=call('currentAllocatedSize'))
  call('release',None)
  return stats
 except (OSError,AttributeError):return {}
def load():
 disk=shutil.disk_usage(ROOT)
 s=dict(disk_total=disk.total,free=disk.free)
 if sys.platform=='darwin':
  vm=out('vm_stat');pages={k:int(v) for k,v in re.findall(r'^([\w ]+):\s+(\d+)\.',vm,re.M)}
  page=ctl('hw.pagesize',16384);pressure=ctl('kern.memorystatus_vm_pressure_level')
  s.update(ram=ctl('hw.memsize'),pressure=pressure,available=page*sum(pages.get(k,0) for k in ['Pages free','Pages inactive','Pages speculative']),compressed=page*pages.get('Pages occupied by compressor',0),swap=out('sysctl','-n','vm.swapusage'))
 elif Path('/proc/meminfo').exists():
  mem={k:int(v)*1024 for k,v in re.findall(r'^(\w+):\s+(\d+) kB',Path('/proc/meminfo').read_text(),re.M)}
  s.update(ram=mem['MemTotal'],available=mem['MemAvailable'],pressure=1)
 elif sys.platform=='win32':
  class _MemStatus(ctypes.Structure):
   _fields_=[('dwLength',ctypes.c_ulong),('dwMemoryLoad',ctypes.c_ulong),('ullTotalPhys',ctypes.c_ulonglong),('ullAvailPhys',ctypes.c_ulonglong),('ullTotalPageFile',ctypes.c_ulonglong),('ullAvailPageFile',ctypes.c_ulonglong),('ullTotalVirtual',ctypes.c_ulonglong),('ullAvailVirtual',ctypes.c_ulonglong),('ullAvailExtendedVirtual',ctypes.c_ulonglong)]
  ms=_MemStatus();ms.dwLength=ctypes.sizeof(_MemStatus)
  if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(ms)):
   pressure=4 if ms.dwMemoryLoad>=95 else 2 if ms.dwMemoryLoad>=80 else 1
   s.update(ram=int(ms.ullTotalPhys),available=int(ms.ullAvailPhys),pressure=pressure)
 s.update(gpu_stats())
 return s
def hardware():
 data=load();gpu={}
 if sys.platform=='darwin':
  raw=out('system_profiler','SPDisplaysDataType','-json')
  if raw:
   block=json.loads(raw)['SPDisplaysDataType'][0]
   gpu={'name':block.get('_name'),'cores':block.get('sppci_cores'),'support':block.get('spdisplays_mtlgpufamilysupport'),'screen':block.get('spdisplays_ndrvs',[{}])[0].get('_spdisplays_resolution')}
 return dict(system=platform.platform(),os=out('sw_vers','-productVersion'),cpu=out('sysctl','-n','machdep.cpu.brand_string') or platform.processor(),threads=os.cpu_count(),gpu=gpu,metal=metal(),blender=(out('blender','-v') or 'missing').splitlines()[0],node=out('node','-v'),**data)
def risk(info,ram_mib,gpu_mib,disk_mib):
 # Incremental peak estimates. On a UMA system the GPU estimate is included in RAM.
 problems=[];heads=[]
 free=info.get('available',0)/MIB
 if info['free']/MIB < max(8192,2*disk_mib+1024):problems.append('磁盘余量不足，需保留临时文件和回退空间')
 if info.get('pressure',0)>=4:problems.append('系统报告严重内存压力')
 if free and ram_mib+800>free:problems.append('预计增量 %.0f MiB，当前可回收估计仅 %.0f MiB'%(ram_mib,free))
 if info.get('pressure',0)>=2:heads.append('系统内存承压，单任务低并发')
 if ram_mib>0 and gpu_mib>ram_mib:problems.append('统一内存估计需含 GPU 增量')
 if info.get('gpu_in_use',0) and info.get('ram',0) and info['gpu_in_use']+gpu_mib*MIB>.6*info['ram']:problems.append('预计 GPU 共享占用过高，请改用分区预览')
 return problems,heads
if __name__=='__main__':
 WORK.mkdir(exist_ok=True)
 report=hardware()
 (WORK/'machine.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
 print(json.dumps(report,ensure_ascii=False,indent=2))
