package main

import (
	"context"
	"database/sql"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"

	// 使用纯 Go 版本的驱动，解决 CGO 编译环境问题
	_ "modernc.org/sqlite"
	"github.com/wailsapp/wails/v2/pkg/runtime"
	"golang.org/x/text/encoding/simplifiedchinese"
)

// ConfigItem 数据库对应的持仓结构
type ConfigItem struct {
	Code string  `json:"code"`
	Cost float64 `json:"cost"`
	Qty  int     `json:"qty"`
}

// StockInfo 传输给前端的实时行情结构
type StockInfo struct {
	Code     string  `json:"code"`
	Name     string  `json:"name"`
	Price    string  `json:"price"`
	Percent  string  `json:"percent"`
	Cost     float64 `json:"cost"`
	Quantity int     `json:"quantity"`
}

type App struct {
	ctx context.Context
	db  *sql.DB
}

func NewApp() *App {
	return &App{}
}

func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
	a.initDB()
	go a.stockMonitorLoop()
}

// initDB 初始化 SQLite
func (a *App) initDB() {
	db, err := sql.Open("sqlite", "./watcher.db")
	if err != nil {
		fmt.Printf("数据库连接失败: %v\n", err)
		return
	}
	a.db = db

	createTableSQL := `CREATE TABLE IF NOT EXISTS portfolio (
		"code" TEXT PRIMARY KEY,
		"cost" REAL,
		"qty" INTEGER
	);`
	_, err = db.Exec(createTableSQL)
	if err != nil {
		fmt.Printf("建表失败: %v\n", err)
		return
	}

	// 只有当数据库完全为空时，才插入初始演示数据
	var count int
	a.db.QueryRow("SELECT COUNT(*) FROM portfolio").Scan(&count)
	if count == 0 {
		a.SavePortfolio([]ConfigItem{
			{Code: "sz002215", Cost: 11.38, Qty: 42},
			{Code: "sz002414", Cost: 14.291, Qty: 42},
		})
	}
}

// LoadPortfolio 加载配置（供前端调用）
func (a *App) LoadPortfolio() []ConfigItem {
	var items []ConfigItem
	if a.db == nil {
		return items
	}
	rows, err := a.db.Query("SELECT code, cost, qty FROM portfolio")
	if err != nil {
		return items
	}
	defer rows.Close()

	for rows.Next() {
		var item ConfigItem
		rows.Scan(&item.Code, &item.Cost, &item.Qty)
		items = append(items, item)
	}
	return items
}

// SavePortfolio 保存配置并持久化（供前端调用）
func (a *App) SavePortfolio(items []ConfigItem) {
	if a.db == nil {
		return
	}
	tx, _ := a.db.Begin()
	tx.Exec("DELETE FROM portfolio")

	stmt, _ := tx.Prepare("INSERT INTO portfolio(code, cost, qty) VALUES(?, ?, ?)")
	defer stmt.Close()

	for _, item := range items {
		if item.Code != "" {
			stmt.Exec(item.Code, item.Cost, item.Qty)
		}
	}
	tx.Commit()
}

func (a *App) stockMonitorLoop() {
	ticker := time.NewTicker(2 * time.Second)
	defer ticker.Stop()

	for {
		select {
		case <-ticker.C:
			// 核心修复：直接从数据库读取最新持仓进行轮询
			items := a.LoadPortfolio()
			if len(items) == 0 {
				continue
			}

			var results []StockInfo
			for _, item := range items {
				info := a.fetchSingleStock(item.Code)
				info.Code = item.Code
				info.Cost = item.Cost
				info.Quantity = item.Qty
				results = append(results, info)
			}
			runtime.EventsEmit(a.ctx, "portfolio_update", results)
		case <-a.ctx.Done():
			if a.db != nil {
				a.db.Close()
			}
			return
		}
	}
}

func (a *App) fetchSingleStock(code string) StockInfo {
	client := &http.Client{Timeout: 5 * time.Second}
	req, _ := http.NewRequest("GET", "http://hq.sinajs.cn/list="+code, nil)
	req.Header.Set("Referer", "http://finance.sina.com.cn")

	resp, err := client.Do(req)
	if err != nil || resp.StatusCode != 200 {
		return StockInfo{Name: "连接中...", Price: "0.00", Percent: "0.00%"}
	}
	defer resp.Body.Close()

	body, _ := io.ReadAll(resp.Body)
	utf8Body, _ := simplifiedchinese.GBK.NewDecoder().Bytes(body)
	parts := strings.Split(string(utf8Body), ",")

	if len(parts) < 4 {
		return StockInfo{Name: "解析中...", Price: "0.00", Percent: "0.00%"}
	}

	namePart := strings.Split(parts[0], "\"")
	name := "未知"
	if len(namePart) > 1 {
		name = namePart[1]
	}

	currentPrice, _ := strconv.ParseFloat(parts[3], 64)
	yesterdayPrice, _ := strconv.ParseFloat(parts[2], 64)

	percent := 0.0
	if yesterdayPrice > 0 {
		percent = (currentPrice - yesterdayPrice) / yesterdayPrice * 100
	}

	return StockInfo{
		Name:    name,
		Price:   fmt.Sprintf("%.2f", currentPrice),
		Percent: fmt.Sprintf("%.2f%%", percent),
	}
}