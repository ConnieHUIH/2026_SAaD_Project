export default function DetailInfo (){

    return(
        <div style={{ marginTop: '32px', textAlign: 'left' }}>
                <p style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '10px', color: '#7da6c3' }}>
                    租借資訊
                </p>

                {/* 文字敘述 */}
                <div style={{ padding: '5px 0px 15px 5px', fontSize: '15px', color: 'var(--text-main, inherit)' }}>
                    <p>1. 捷運車站及地下街營運時間提供寄物、取物服務（淡水站不限）。</p>
                    <p>2. 置物櫃嚴禁寄放易腐、易燃及任何危險物品。</p>
                    <p>3. 旅客存放如逾24小時，置物櫃管理單位得將物品取出移至他處繼續收費保管30天，屆時密碼因逾期則失效無法開啟，旅客須電洽置物櫃管理公司服務專線02-27253996/0982988698取物。超過30天未取回之物品管理單位將逕行處理，恕不負賠償責任。</p>
                    <p>4. 服務詳細資訊與疑問可至 Taipei Metro 台北大眾捷運股份有限公司官網：https://www.metro.taipei/cp.aspx?n=074C9E96AEC24806</p>
                </div>

                {/* 項目容器 */}
                <div style={{
                    padding: '24px',
                    borderRadius: '12px',
                    backgroundColor: 'var(--card-bg)',
                    boxShadow: '0 1px 3px var(--shadow)',
                    color: 'var(--text-main, inherit)'
                }}>
                    {/* 3欄格線 */}
                    <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                    gap: '24px',
                    color: 'var(--text)'
                    }}>
                    {/* 6 個項目 */}
                    {[
                        { title: '全天候安全監控', desc: '06:00 - 24:00 可自由進出，24小時CCTV錄影保障', icon: '/RentPageDetail/cctv.svg' },
                        { title: '尺寸對照', desc: '線上清晰標明櫃位尺寸提供對照，大格(L)約可放置 29 吋行李箱，小格(S)約可放置 20 吋行李箱。請仍以現場實際格位尺寸為準。', icon: '/RentPageDetail/size.svg' },
                        { title: '多元支付方式', desc: '投幣/悠遊卡/電子支付(線上僅提供電子支付)', icon: '/RentPageDetail/pay.svg' },
                        { title: '數位取件憑證', desc: '專屬 QR Code 和 取件碼 於租借開始時間時至現場掃描，即可輕鬆無限次開箱。', icon: '/RentPageDetail/qrcode.svg' },
                        { title: '取消與退費', desc: '可於租借開始時間前至【預約查看】專區線上進行取消，24 小時前取消全額退款。', icon: '/RentPageDetail/calandar.svg' },
                        { title: '逾期處理', desc: '若超過預定結束時間未取件，將不進行退款，請留意還櫃時間。', icon: '/RentPageDetail/time.svg' },
                    ].map((item, index) => (
                        <div key={index} style={{
                        display: 'flex',
                        alignItems: 'center', 
                        gap: '12px',
                        padding: '16px',
                        backgroundColor: 'color-mix(in srgb, var(--border) 40%, transparent',
                        borderRadius: '8px'
                        }}>
                        {/* SVG */}
                        <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px' }}>
                            <img 
                            src={item.icon} 
                            alt={item.title} 
                            style={{ width: '28px', height: '28px', objectFit: 'contain' }} 
                            />
                        </div>
                        
                        {/* 文字區塊 */}
                        <div style={{ 
                            display: 'flex', 
                            flexDirection: 'column', 
                            justifyContent: 'center', // 確保多行文字在格子內上下置中
                            height: '100%' 
                        }}>
                            <div style={{ fontWeight: 'bold', fontSize: '14px', marginBottom: '4px', color: 'var(--text-main, inherit)' }}>
                            {item.title}
                            </div>
                            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                            {item.desc}
                            </div>
                        </div>
                        </div>
                    ))}
                    </div>
                </div>

                </div>
    )
}