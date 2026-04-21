整理一个一键启动所有前后端服务的脚本， 一个一键停止所有前后端服务的脚本， 移除现有的 start.sh , frontend.
整理一个查看状态的脚本，

启动脚本要保证MYSQL启动，但是停止脚本就不要停掉MYSQL， 另外启动如果重复执行， 算重启；
益阳

启动脚本和停止脚本分三个; status.sh 显示所有城市的运行状态， stop.sh关闭所有的前后端服务， 除了DB；
# beijing
start_bj.sh
stop_bj.sh

# shanghai
start_sh.sh
stop_sh.sh

# yiyang
start_yy.sh
stop_yy.

http://localhost:3001/admin.html 验证所有功能， 尤其是左侧菜单的功能， 每一个点进去， 显示的数据能功能都是正确的， 把测试方法沉淀到测试用例， 每次有改动都要执行一次；
[尝试使用浏览器访问](http://localhost:3001/admin.html) 直接测试