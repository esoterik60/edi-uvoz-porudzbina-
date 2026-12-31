package qa.edi.pages;

import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

import java.time.Duration;

/** Odoo stranica za prijavu (http://host:8069/web/login). */
public class LoginPage {
    private final WebDriver driver;
    private final WebDriverWait wait;

    private static final By LOGIN = By.cssSelector("input[name='login']");
    private static final By PASSWORD = By.cssSelector("input[name='password']");
    private static final By SUBMIT = By.cssSelector("button[type='submit']");

    public LoginPage(WebDriver driver) {
        this.driver = driver;
        this.wait = new WebDriverWait(driver, Duration.ofSeconds(20));
    }

    public void open(String baseUrl) {
        driver.get(baseUrl + "/web/login");
        wait.until(ExpectedConditions.visibilityOfElementLocated(LOGIN));
    }

    public void login(String user, String password) {
        driver.findElement(LOGIN).clear();
        driver.findElement(LOGIN).sendKeys(user);
        driver.findElement(PASSWORD).clear();
        driver.findElement(PASSWORD).sendKeys(password);
        driver.findElement(SUBMIT).click();
        // Posle prijave Odoo otvara /odoo ili /web#home; cekamo da nestane forma za prijavu.
        wait.until(ExpectedConditions.invisibilityOfElementLocated(LOGIN));
    }
}
