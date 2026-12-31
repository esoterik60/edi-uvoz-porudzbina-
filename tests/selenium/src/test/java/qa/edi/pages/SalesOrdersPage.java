package qa.edi.pages;

import org.openqa.selenium.By;
import org.openqa.selenium.Keys;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

import java.time.Duration;
import java.util.List;

/**
 * Odoo 19 ekran Sales > Orders (/odoo/sales/orders ili /odoo/action-sale.action_orders).
 * Lokatori su pisani prema Odoo 19 Community listi i formi; ako se ekran promeni, menja se samo ova klasa.
 */
public class SalesOrdersPage {
    private final WebDriver driver;
    private final WebDriverWait wait;

    private static final By SEARCH_INPUT = By.cssSelector(".o_searchview_input");
    private static final By ROWS = By.cssSelector(".o_list_table tbody tr.o_data_row");
    private static final By STATUS_SALE = By.xpath("//span[contains(@class,'o_statusbar_status')]//button[normalize-space()='Sales Order']");
    private static final By ORDER_LINE_ROWS = By.cssSelector(".o_field_x2many_list[name='order_line'] tbody tr.o_data_row");

    public SalesOrdersPage(WebDriver driver) {
        this.driver = driver;
        this.wait = new WebDriverWait(driver, Duration.ofSeconds(20));
    }

    public void openOrders(String baseUrl) {
        driver.get(baseUrl + "/odoo/action-sale.action_orders");
        wait.until(ExpectedConditions.visibilityOfElementLocated(SEARCH_INPUT));
    }

    /** Ukuca broj porudzbine kupca u pretragu i ceka da lista prikaze redove. */
    public void search(String text) {
        WebElement input = driver.findElement(SEARCH_INPUT);
        input.click();
        input.sendKeys(text);
        input.sendKeys(Keys.ENTER);
        wait.until(ExpectedConditions.presenceOfAllElementsLocatedBy(ROWS));
    }

    public List<WebElement> rows() {
        return driver.findElements(ROWS);
    }

    public String firstRowText() {
        return rows().get(0).getText();
    }

    public void openFirstRow() {
        rows().get(0).click();
        wait.until(ExpectedConditions.visibilityOfElementLocated(STATUS_SALE));
    }

    /** Status u zaglavlju naloga mora biti "Sales Order" (potvrdjena porudzbina). */
    public boolean isConfirmedSaleOrder() {
        return !driver.findElements(STATUS_SALE).isEmpty();
    }

    /** Broj redova u tabeli Order Lines na formi naloga. */
    public int orderLineCount() {
        wait.until(ExpectedConditions.presenceOfAllElementsLocatedBy(ORDER_LINE_ROWS));
        return driver.findElements(ORDER_LINE_ROWS).size();
    }

    public String formText() {
        return driver.findElement(By.cssSelector(".o_form_view")).getText();
    }
}
