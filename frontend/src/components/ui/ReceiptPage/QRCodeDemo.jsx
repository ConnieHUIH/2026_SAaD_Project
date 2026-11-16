import { QRCodeSVG } from 'qrcode.react';

export default function DummyQRCode({ orderId = 'DEMO-2026-8888' }) {
    const urldemo = 'https://raw.githubusercontent.com/ConnieHUIH/2026_SAaD_Project/tree/main/frontend/public/demo/demo-comfirm.jpg'

    return (
        <div style={{ padding: '16px', background: '#fff', display: 'inline-block' }}>
        <QRCodeSVG 
            value={urldemo}
            size={128} 
            fgColor="#333333"
            bgColor="#ffffff"
        />
        </div>
    );
}
