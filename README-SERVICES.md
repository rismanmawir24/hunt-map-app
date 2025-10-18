# Hunt Map Services Documentation

## 🎯 Service Ports Overview

### Main Application
- **Port**: `8947` 
- **URL**: `http://localhost:8947`
- **Purpose**: Hunt Map Generator main application
- **Service**: `Hunt Map Generator` (Windows Service)
- **Status**: Auto-start enabled

### Service Control Panel  
- **Port**: `9527`
- **URL**: `http://localhost:9527`
- **Purpose**: Monitor and control Hunt Map services
- **Service**: `Hunt Map Control Panel` (Windows Service) 
- **Status**: Auto-start enabled

### Public Access
- **Domain**: `https://qr-drive.uk`
- **Tunnel**: Cloudflare Tunnel (`656f9ed3-133e-46b3-8ac9-476110db20f4`)
- **Backend**: Routes to `localhost:8947`

## 🔧 Service Management

### Windows Services
1. **Hunt Map Generator** (`huntmapgenerator.exe`)
   - Main application server
   - Auto-starts on boot
   - Runs on port 8947

2. **Hunt Map Control Panel** (`huntmapcontrolpanel.exe`)
   - Service monitoring and control interface
   - Auto-starts on boot  
   - Runs on port 9527

### Cloudflare Tunnel
- **Name**: `Hunt-maps`
- **Mode**: Auto-start via Windows Startup
- **Script**: `start-tunnel.bat`
- **Location**: Windows Startup folder

## 🚀 Quick Access

### Control Panel Features
- ✅ Real-time service status monitoring
- ✅ Start/Stop/Restart individual services  
- ✅ System information display
- ✅ Quick links to all endpoints
- ✅ Auto-refresh every 30 seconds

### Available Commands
- **Start All**: Start main app + tunnel
- **Stop All**: Stop all services
- **Restart All**: Restart all services  
- **Refresh**: Update status display

## 📁 File Structure

```
C:\Projects\hunt-map-app\
├── server.js                    # Main application (port 8947)
├── service-server.js            # Control panel (port 9527)  
├── install-service.js           # Install main service
├── install-service-panel.js     # Install control panel service
├── uninstall-service.js         # Uninstall main service
├── uninstall-service-panel.js   # Uninstall control panel service
├── start-tunnel.bat            # Cloudflare tunnel starter
├── open-control-panel.bat      # Quick access to control panel
└── cloudflared-config.yml      # Tunnel configuration
```

## 🔗 Service URLs

| Service | Local URL | Description |
|---------|-----------|-------------|
| Main App | http://localhost:8947 | Hunt Map Generator |
| Control Panel | http://localhost:9527 | Service Management |
| Public Access | https://qr-drive.uk | Global Access |
| Status API | http://localhost:9527/api/service/status | Service Status JSON |
| Config API | http://localhost:9527/api/service/config | Configuration JSON |

## ⚙️ Auto-Start Configuration

### On System Boot:
1. ✅ **Hunt Map Generator Service** starts automatically
2. ✅ **Hunt Map Control Panel Service** starts automatically  
3. ✅ **Cloudflare Tunnel** starts via Windows Startup script

### Manual Control:
- Use Control Panel at `http://localhost:9527`
- Or use Windows Services Manager (`services.msc`)
- Or use command line tools

## 🛡️ Security Notes

- Services run under system account
- Ports 8947 and 9527 are locally bound
- Public access only through Cloudflare Tunnel
- No authentication required for local access
- Control panel has service management capabilities

## 📊 Monitoring

The Control Panel provides real-time monitoring of:
- Service status (Running/Stopped/Unknown)
- Port availability  
- System resource usage
- Tunnel connection status
- Process information

Access the monitoring dashboard at: **http://localhost:9527**