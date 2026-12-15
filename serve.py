#!/usr/bin/env python3
"""Serve the game over HTTPS on the LAN (phones only allow tilt sensors on HTTPS)."""
import http.server, ssl, socket, subprocess, os

PORT = 8443
os.chdir(os.path.dirname(os.path.abspath(__file__)))
ip = subprocess.run(["ipconfig", "getifaddr", "en0"], capture_output=True, text=True).stdout.strip() or socket.gethostbyname(socket.gethostname())
os.makedirs(".cert", exist_ok=True)
if not os.path.exists(".cert/key.pem"):
    subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "825",
                    "-keyout", ".cert/key.pem", "-out", ".cert/cert.pem", "-subj", "/CN=F1 Mobile dev",
                    "-addext", f"subjectAltName=IP:{ip},DNS:localhost"], check=True, capture_output=True)
ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
ctx.load_cert_chain(".cert/cert.pem", ".cert/key.pem")
class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):  # always serve the latest files (no stale game code on the phone)
        self.send_header("Cache-Control", "no-store"); super().end_headers()
srv = http.server.ThreadingHTTPServer(("", PORT), NoCache)
srv.socket = ctx.wrap_socket(srv.socket, server_side=True)
print(f"Open on your phone: https://{ip}:{PORT}  (accept the certificate warning once)\nCtrl+C to stop")
srv.serve_forever()
