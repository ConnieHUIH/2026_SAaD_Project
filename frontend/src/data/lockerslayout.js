/*export const LOCKER_LAYOUTS = {
  'store-taipei-station': {
    '1 區': { //小1 (34x60) //大2 (88x60) //大3 (58x90)
      cols: 12,                    
      cells: [
        //櫃子模組1
        // === 第 1 欄 (最左)：大2、大2、大2 ===
      { code: 'A01', col: 1, row: 1, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'A02', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'A03', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
        // === 第 2 欄 (左)：大2、大2、大2 ===
      { code: 'B01', col: 1, row: 1, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'B02', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'B03', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
        // === 第 3 欄 (左)：大2、大2、大2 ===
      { code: 'C01', col: 1, row: 1, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'C02', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'C03', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
        // === 第 4 欄 (左)：大2、大2、大2 ===
      { code: 'D01', col: 1, row: 1, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'D02', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'D03', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
        // === 第 5 欄 (中)：不能選取區域 ===
      { code: 'KIOSK', col: 3, row: 1, colSpan: 1, rowSpan: 9, sizeLabel: '中控螢幕', disabled: true },
        // === 第 6 欄 (右)：大2、大2、大2 ===
      { code: 'F01', col: 1, row: 1, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'F02', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'F03', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
        // === 第 7 欄 (最右)：大2、大2、大2 ===
      { code: 'G01', col: 1, row: 1, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'G02', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'G03', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },

        //櫃子模組2
        // === 第 1 欄 (最左)：大2、大2、大2 ===
      { code: 'A11', col: 1, row: 1, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'A12', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'A13', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
        // === 第 2 欄 (左)：大2、大2、大2 ===
      { code: 'B11', col: 1, row: 1, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'B12', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'B13', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
        // === 第 3 欄 (中)：不能選取區域 ===
      { code: 'KIOSK', col: 3, row: 1, colSpan: 1, rowSpan: 9, sizeLabel: '中控螢幕', disabled: true },
        // === 第 4 欄 (右)：大2、大2、大2 ===
      { code: 'C11', col: 1, row: 1, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'C12', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'C13', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
        // === 第 5 欄 (最右)：大2、大2、大2 ===
      { code: 'D11', col: 1, row: 1, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'D12', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'D13', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },

        //櫃子模組3
        // === 第 1 欄 (最左)：小、小、小、小、小 ===
        // === 第 2 欄 (左)：小、小、小、小、小 ===
        // === 第 3 欄 (中)：不能選取區域 ===
        // === 第 4 欄 (右)：小、小、小、小、小 ===
        // === 第 5 欄 (右)：小、小、小、小、小===
        // === 第 6 欄 (右)：大3、大3===
        // === 第 7 欄 (右)：大3、大3 ===
        // === 第 8 欄 (右)：大3、大3 ===
        // === 第 9 欄 (最右)：大3、大3 ===

        //櫃子模組4
        // === 第 1 欄 (最左)：小、小、小、小、小 ===
        // === 第 2 欄 (左)：小、小、小、小、小 ===
        // === 第 3 欄 (中)：不能選取區域 ===
        // === 第 4 欄 (右)：小、小、小、小、小 ===
        // === 第 5 欄 (右)：小、小、小、小、小===
        // === 第 6 欄 (右)：大3、大3===
        // === 第 7 欄 (右)：大3、大3 ===
        // === 第 8 欄 (右)：大3、大3 ===
        // === 第 9 欄 (最右)：大3、大3 ===

        //櫃子模組5
        // === 第 1 欄 (最左)：大3、大3 ===
        // === 第 2 欄 (左)：大3、大3  ===
        // === 第 3 欄 (中)：小、不能選取區域、小 ===
        // === 第 4 欄 (右)：大3、大3  ===
        // === 第 5 欄 (右)：大3、大3 ===
        // === 第 6 欄 (右)：大3、大3 ===
        // === 第 7 欄 (右)：大3、大3  ===
        // === 第 8 欄 (右)：大3、大3  ===
        // === 第 9 欄 (最右)：大3、大3  ===

        //櫃子模組6
        // === 第 1 欄 (最左)：大3、大3 ===
        // === 第 2 欄 (左)：大3、大3  ===
        // === 第 3 欄 (中)：不能選取區域 ===
        // === 第 4 欄 (右)：大3、大3  ===
        // === 第 5 欄 (最右)：大3、大3  ===
      ]
    },
    '2 區': { //小1 (34x60) //大2 (88x60)
      cols: 9,                      
      cells: [
        // === 第 1 欄 (最左)：小、小、小、小 ===
      { code: 'A01', col: 1, row: 1, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'A02', col: 1, row: 2, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'A03', col: 1, row: 3, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'A04', col: 1, row: 4, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
        // === 第 2 欄 (最左)：小、小、小、小 ===
      { code: 'B01', col: 2, row: 1, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'B02', col: 2, row: 2, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'B03', col: 2, row: 3, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'B04', col: 2, row: 4, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
        // === 第 3 欄 (中)：不能選取區域 ===
      { code: 'KIOSK', col: 3, row: 1, colSpan: 1, rowSpan: 4, sizeLabel: '中控螢幕', disabled: true },
        // === 第 4 欄 (右)：小、小、小、小 ===
      { code: 'D01', col: 1, row: 1, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'D02', col: 1, row: 2, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'D03', col: 1, row: 3, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'D04', col: 1, row: 4, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
        // === 第 5 欄 (右)：小、小、小、小 ===
      { code: 'E01', col: 1, row: 1, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'E02', col: 1, row: 2, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'E03', col: 1, row: 3, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'E04', col: 1, row: 4, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
        // === 第 6 欄 (右)：大、大 ===
      { code: 'F01', col: 1, row: 1, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'F02', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
        // === 第 7 欄 (右)：大、大 ===
      { code: 'G01', col: 1, row: 1, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'G02', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
        // === 第 8 欄 (右)：大、大 ===
      { code: 'H01', col: 1, row: 1, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'H02', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
        // === 第 9 欄 (最右)：大、大 ===
      { code: 'I01', col: 1, row: 1, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      { code: 'I02', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大2 (88x60)' },
      ]
    },    
  },
  'store-songshan-airport': { //松山機場站 //小1 (34x60) //大1 (75x60)
    cols: 3,
    cells: [
        // === 第 1 欄 (最左)：小、小、小、大 ===
      { code: 'A01', col: 1, row: 1, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'A02', col: 1, row: 2, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'A03', col: 1, row: 3, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'A04', col: 1, row: 4, colSpan: 1, rowSpan: 2, sizeLabel: '大1 (75x60)' },

      // === 第 2 欄 (左數第二)：小、小、小、大 ===
      { code: 'B01', col: 2, row: 1, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'B02', col: 2, row: 2, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'B03', col: 2, row: 3, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'B04', col: 2, row: 4, colSpan: 1, rowSpan: 2, sizeLabel: '大1 (75x60)' },

      // === 第 3 欄 (最右)：小、不能選取區域、小 ===
      { code: 'C01', col: 3, row: 1, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'KIOSK', col: 3, row: 2, colSpan: 1, rowSpan: 3, sizeLabel: '中控螢幕', disabled: true },
      { code: 'C02', col: 3, row: 5, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
    ]
  },
  'store-memorial-hall': { //國父紀念館站 //小2 (34x90) //大3 (58x90) 40小(24)12大(8)=>16小4大 2大2大K4小4小4小4小
    cols: 11,
    cells: [
        // === 第 1 欄 (最左)：大、大 ===
      { code: 'A01', col: 1, row: 1, colSpan: 1, rowSpan: 2, sizeLabel: '大3 (58x90)' },
      { code: 'A02', col: 1, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大3 (58x90)' },

      // === 第 2 欄 (左數第二)：大、大 ===
      { code: 'B01', col: 2, row: 1, colSpan: 1, rowSpan: 2, sizeLabel: '大3 (58x90)' },
      { code: 'B02', col: 2, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大3 (58x90)' },

      // === 第 3 欄 (左數第三)：小、小、小、小 ===
      { code: 'C01', col: 2, row: 1, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },
      { code: 'C02', col: 2, row: 2, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },
      { code: 'C03', col: 2, row: 3, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },
      { code: 'C04', col: 2, row: 4, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },

      // === 第 4 欄 (左數第四)：小、小、小、小 ===
      { code: 'D01', col: 2, row: 1, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },
      { code: 'D02', col: 2, row: 2, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },
      { code: 'D03', col: 2, row: 3, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },
      { code: 'D04', col: 2, row: 4, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },

      // === 第 5 欄 (最中)：不能選取區域 ===
      { code: 'KIOSK', col: 3, row: 1, colSpan: 1, rowSpan: 4, sizeLabel: '中控螢幕', disabled: true },

      // === 第 6 欄 (右數第六)：小、小、小、小 ===
      { code: 'F01', col: 2, row: 1, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },
      { code: 'F02', col: 2, row: 2, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },
      { code: 'F03', col: 2, row: 3, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },
      { code: 'F04', col: 2, row: 4, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },

      // === 第 7 欄 (右數第五)：小、小、小、小 ===
      { code: 'G01', col: 2, row: 1, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },
      { code: 'G02', col: 2, row: 2, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },
      { code: 'G03', col: 2, row: 3, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },
      { code: 'G04', col: 2, row: 4, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },

        // === 第 8 欄 (右數第四)：大、大 ===
      { code: 'H01', col: 2, row: 1, colSpan: 1, rowSpan: 2, sizeLabel: '大3 (58x90)' },
      { code: 'H02', col: 2, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大3 (58x90)' },

      // === 第 9 欄 (右數第三)：大、大 ===
      { code: 'I01', col: 2, row: 1, colSpan: 1, rowSpan: 2, sizeLabel: '大3 (58x90)' },
      { code: 'I02', col: 2, row: 2, colSpan: 1, rowSpan: 2, sizeLabel: '大3 (58x90)' },

      // === 第 10 欄 (右數第二)：小、小、小、小 ===
      { code: 'J01', col: 2, row: 1, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },
      { code: 'J02', col: 2, row: 2, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },
      { code: 'J03', col: 2, row: 3, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },
      { code: 'J04', col: 2, row: 4, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },

      // === 第 11 欄 (最右)：小、小、小、小 ===
      { code: 'K01', col: 2, row: 1, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },
      { code: 'K02', col: 2, row: 2, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },
      { code: 'K03', col: 2, row: 3, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },
      { code: 'K04', col: 2, row: 4, colSpan: 1, rowSpan: 1, sizeLabel: '小2 (34x90)' },

    ]
  },
  'store-taipei-arena': { //台北小巨蛋站 //小1 (34x60) //大1 (75x60)
    cols: 7,
    cells: [
        // === 第 1 欄 (最左)：小、小、小、大 ===
      { code: 'A01', col: 1, row: 1, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'A02', col: 1, row: 2, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'A03', col: 1, row: 3, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'A04', col: 1, row: 4, colSpan: 1, rowSpan: 2, sizeLabel: '大1 (75x60)' },

      // === 第 2 欄 (左數第二)：小、小、小、大 ===
      { code: 'B01', col: 2, row: 1, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'B02', col: 2, row: 2, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'B03', col: 2, row: 3, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'B04', col: 2, row: 4, colSpan: 1, rowSpan: 2, sizeLabel: '大1 (75x60)' },

      // === 第 3 欄 (左數第三)：小、小、小、大 ===
      { code: 'C01', col: 2, row: 1, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'C02', col: 2, row: 2, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'C03', col: 2, row: 3, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'C04', col: 2, row: 4, colSpan: 1, rowSpan: 2, sizeLabel: '大1 (75x60)' },

      // === 第 4 欄 (左數第四)：小、小、小、大 ===
      { code: 'D01', col: 2, row: 1, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'D02', col: 2, row: 2, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'D03', col: 2, row: 3, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'D04', col: 2, row: 4, colSpan: 1, rowSpan: 2, sizeLabel: '大1 (75x60)' },

      // === 第 5 欄 (最中)：小、不能選取區域、小 ===
      { code: 'E01', col: 2, row: 1, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'KIOSK', col: 3, row: 1, colSpan: 1, rowSpan: 2, sizeLabel: '中控螢幕', disabled: true },
      { code: 'E02', col: 2, row: 1, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },

      // === 第 6 欄 (右數第二)：小、小、小、大 ===
      { code: 'F01', col: 2, row: 1, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'F02', col: 2, row: 2, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'F03', col: 2, row: 3, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'F04', col: 2, row: 4, colSpan: 1, rowSpan: 2, sizeLabel: '大1 (75x60)' },

      // === 第 7 欄 (最右)：小、小、小、大 ===
      { code: 'G01', col: 2, row: 1, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'G02', col: 2, row: 2, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'G03', col: 2, row: 3, colSpan: 1, rowSpan: 1, sizeLabel: '小1 (34x60)' },
      { code: 'G04', col: 2, row: 4, colSpan: 1, rowSpan: 2, sizeLabel: '大1 (75x60)' },
    ]
  },
}
*/


// 描述每一面櫃牆(模組),每個字串是「一欄」,由上往下:
//   L = 大格(高 2 列)   S = 小格(高 1 列)   K = 中控螢幕(自動填滿該欄剩餘高度,不能選)
// 例:'SSSL' = 三個小格 + 一個大格;'SKS' = 小格、中控、小格
// 欄位由左到右排列。真實櫃號(L001、S001…)會依序自動對上。
// 注意:格數要和後端 seed_data.py 的 total 一致,否則首頁數字和這裡的格數會對不上。

export const LOCKER_LAYOUTS = {
  'store-taipei-station': {
    '1 區': { //小1 (34x60) //大2 (88x60) //大3 (58x90)
      modules: [
        { name: '櫃組 1',  sizes: { L: 'L2 (高88 x 深60 x 寬42)' }, columns: ['LLL', 'LLL', 'LLL', 'LLL', 'K', 'LLL', 'LLL'] },
        { name: '櫃組 2',  sizes: { L: 'L2 (高88 x 深60 x 寬42)' }, columns: ['LLL', 'LLL', 'K', 'LLL', 'LLL'] },
        { name: '櫃組 3',  sizes: { S: 'S1 (高34 x 深60 x 寬42)', L: 'L3 (高58 x 深90 x 寬42)' }, columns: ['SSSSS', 'SSSSS', 'K', 'SSSSS', 'SSSSS', 'LL', 'LL', 'LL', 'LL'] },
        { name: '櫃組 4', sizes: { S: 'S1 (高34 x 深60 x 寬42)', L: 'L3 (高58 x 深90 x 寬42)' }, columns: ['SSSSS', 'SSSSS', 'K', 'SSSSS', 'SSSSS', 'LL', 'LL', 'LL', 'LL'] },
        { name: '櫃組 5', sizes: { S: 'S1 (高34 x 深60 x 寬42)', L: 'L3 (高58 x 深90 x 寬42)' }, columns: ['LL', 'LL', 'SKS', 'LL', 'LL', 'LL', 'LL', 'LL', 'LL'] },
        { name: '櫃組 6', sizes: { S: 'S1 (高34 x 深60 x 寬42)', L: 'L3 (高58 x 深90 x 寬42)' }, columns: ['LL', 'LL', 'K', 'LL', 'LL'] }
      ]
    },
    '2 區': { //小1 (34x60) //大2 (88x60)
      modules: [
        { name: '櫃組 1', sizes: { S: 'S1 (高34 x 深60 x 寬42)', L: 'L2 (高88 x 深60 x 寬42)' },  
        columns: ['SSSSS', 'SSSSS', 'K', 'SSSSS', 'SSSSS', 'LL', 'LL', 'LL', 'LL'] }
      ]
    }
  },

  'store-songshan-airport': { //松山機場站 //小1 (34x60) //大1 (75x60)
    '主區': {
      modules: [
        { name: '櫃組 1', sizes: { S: 'S1 (高34 x 深60 x 寬42)', L: 'L1 (高75 x 深60 x 寬42)' },
         columns: ['SSSL', 'SSSL', 'SKS'] }
      ]
    }
  },

  'store-taipei-arena': { //台北小巨蛋站 //小1 (34x60) //大1 (75x60)
    '主區': {
      modules: [
        { name: '櫃組 1', sizes: { S: 'S1 (高34 x 深60 x 寬42)', L: 'L1 (高75 x 深60 x 寬42)' },
        columns: ['SSSL', 'SSSL', 'SSSL', 'SSSL', 'SKS', 'SSSL', 'SSSL'] }
      ]
    }
  },

  'store-memorial-hall': { //國父紀念館站 //小2 (34x90) //大3 (58x90) // 2大2大K4小4小4小4小
    '主區': {
      modules: [
        {
          name: '櫃組 1',
          sizes: { S: 'S2 (高34 x 深90 x 寬42)', L: 'L3 (高58 x 深90 x 寬42)' },
          columns: ['LL', 'LL', 'SSSS', 'SSSS','K',
                    'SSSS', 'SSSS', 'LL', 'LL', 'SSSS', 'SSSS']
        },
        {
          name: '櫃組 2',
          sizes: { S: 'S2 (高34 x 深90 x 寬42)', L: 'L3 (高58 x 深90 x 寬42)' },
          columns: ['LL', 'LL', 'K',
                    'SSSS', 'SSSS', 'SSSS', 'SSSS']
        }
      ]
    }
  }
}